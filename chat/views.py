from django.shortcuts import render, redirect
from django.http import JsonResponse, StreamingHttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.contrib.auth.decorators import login_required
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import AuthenticationForm
import requests
import json
import threading
from .models import ChatSession, ChatMessage, MemoryItem
from .services import chat_stream, extract_facts

def login_view(request):
    print(f"DEBUG: Login View Accessed. Method: {request.method}")
    if request.method == 'POST':
        form = AuthenticationForm(request, data=request.POST)
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            print(f"DEBUG: User {user.username} logged in successfully. Redirecting to index.")
            return redirect('index')
        else:
            print(f"DEBUG: Login failed. Errors: {form.errors}")
    else:
        form = AuthenticationForm()
    return render(request, 'chat/login.html', {'form': form})

def logout_view(request):
    logout(request)
    return redirect('login')

@login_required
def index(request):
    """Render the main chat interface."""
    return render(request, 'chat/index.html')

@login_required
@require_http_methods(["GET"])
def get_models(request):
    """Return list of available Ollama models."""
    models = services.get_models()
    return JsonResponse({'models': models})

@csrf_exempt
@require_http_methods(["POST"])
@login_required
def create_session(request):
    """Create a new chat session."""
    session = ChatSession.objects.create()
    return JsonResponse({'id': session.id, 'title': session.title})

@require_http_methods(["GET"])
def get_sessions(request):
    """List all chat sessions."""
    sessions = list(ChatSession.objects.values('id', 'title', 'created_at').order_by('-updated_at'))
    return JsonResponse({'sessions': sessions})

@require_http_methods(["GET"])
def get_session_messages(request, session_id):
    """Get messages for a specific session."""
    try:
        session = ChatSession.objects.get(id=session_id)
        messages = list(session.messages.values('role', 'content', 'created_at').order_by('created_at'))
        return JsonResponse({'messages': messages})
    except ChatSession.DoesNotExist:
         return JsonResponse({'error': 'Session not found'}, status=404)

@csrf_exempt
@require_http_methods(["DELETE"])
def delete_session(request, session_id):
    """Delete a chat session."""
    try:
        ChatSession.objects.filter(id=session_id).delete()
        return JsonResponse({'status': 'success'})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["DELETE"])
def delete_session(request, session_id):
    """Delete a chat session."""
    try:
        ChatSession.objects.filter(id=session_id).delete()
        return JsonResponse({'status': 'success'})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def chat(request):
    """
    Handle chat request.
    Expects JSON body with 'model', 'messages', and optional 'session_id'.
    Returns a streaming response.
    """
    try:
        data = json.loads(request.body)
        model = data.get('model')
        frontend_messages = data.get('messages') # We'll usage this mainly for the *new* message
        session_id = data.get('session_id')
        
        if not model or not frontend_messages:
            return JsonResponse({'error': 'Missing model or messages'}, status=400)
            
        print(f"DEBUG: Chat Request. Session: {session_id}. Newest msg: {frontend_messages[-1]['content'][:20]}")

        # 1. Get or Create Session
        if session_id:
            try:
                session = ChatSession.objects.get(id=session_id)
                print(f"DEBUG: Using existing session {session.id}")
            except ChatSession.DoesNotExist:
                session = ChatSession.objects.create(title=frontend_messages[0]['content'][:30] if frontend_messages else "New Chat")
                print(f"DEBUG: Session {session_id} not found. Created NEW session {session.id}")
        else:
             session = ChatSession.objects.create(title=frontend_messages[0]['content'][:30] if frontend_messages else "New Chat")
             print(f"DEBUG: No session_id provided. Created NEW session {session.id}")

        # 2. Extract and Save NEW User Message
        # We assume the last message from frontend is the new user input.
        # Frontend sends full history, so we look at the last one.
        new_user_message = frontend_messages[-1]
        
        # Verify it is indeed a user message and likely new (simple check)
        if new_user_message['role'] == 'user':
            # Save to DB
            ChatMessage.objects.create(session=session, role='user', content=new_user_message['content'])
            
            # Update title if it's "New Chat"
            if session.title == "New Chat":
                session.title = new_user_message['content'][:30]
                session.save()
            
            # --- Auto-Extraction Logic ---
            def extraction_worker(text):
                facts = services.extract_facts(text)
                if facts:
                    print(f"DEBUG: Auto-Extracted Facts: {facts}")
                    for fact in facts:
                        # Avoid duplicates (simple check)
                        if not MemoryItem.objects.filter(content=fact).exists():
                            MemoryItem.objects.create(content=fact, source="Auto-Extracted")

            # Run in background to not block chat stream
            threading.Thread(target=extraction_worker, args=(new_user_message['content'],)).start()
            # -----------------------------

        # 3. Reconstruct Full History from DB for Context
        # This ensures backend works even if frontend sends partial history
        db_messages = session.messages.order_by('created_at').all()
        
        # Convert to format for Ollama
        full_context_messages = []
        for msg in db_messages:
            full_context_messages.append({'role': msg.role, 'content': msg.content})
            
        # 4. Inject Global Memory & System Prompt
        memories = MemoryItem.objects.all()
        memory_text = ""
        if memories.exists():
            memory_text = "\n".join([f"- {m.content} (Source: {m.source})" for m in memories])
            
        system_prompt_content = (
            f"You are a helpful AI assistant. You have access to the following 'Global Memory' (facts known across all conversations).\n"
            f"Use these memories if relevant. Always prioritize the flow of the current conversation.\n"
        )
        
        if memory_text:
            system_prompt_content += f"\n=== GLOBAL MEMORY ===\n{memory_text}\n=== END MEMORY ===\n"
        
        # Always insert System Prompt
        full_context_messages.insert(0, {'role': 'system', 'content': system_prompt_content})
        
        print(f"DEBUG: Context Prompt Length: {len(system_prompt_content)}")
        print(f"DEBUG: Full Message History Count: {len(full_context_messages)}")
        # print(f"DEBUG: Last Msg: {full_context_messages[-1]}")
            
        # 5. Stream Response
            
        # 5. Stream Response
        # Note: We don't need `system_context` arg for `chat_stream` anymore since we injected it manually above.
        # We will update `services.py` to handle this or just pass empty context.
        # Check `services.py`: It prepends system prompt if `system_context` is not empty.
        # To avoid double system prompt, we pass empty string to `system_context` arg of `chat_stream`
        # and handle the full message list here.
        
        generator = services.chat_stream(model, full_context_messages, system_context="")
        
        def persistence_wrapper():
             full_ai_content = []
             for item in generator:
                 yield item
                 try:
                     d = json.loads(item)
                     if 'message' in d:
                         full_ai_content.append(d['message']['content'])
                 except: pass
             
             # Save AI response to DB
             if full_ai_content:
                ChatMessage.objects.create(session=session, role='assistant', content="".join(full_ai_content))
                session.save() # touch updated_at

        return StreamingHttpResponse(persistence_wrapper(), content_type='application/x-ndjson')
        
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid JSON'}, status=400)
    except Exception as e:
        print(f"ERROR in chat view: {e}")
        return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def add_memory(request):
    """Add a text memory item."""
    try:
        data = json.loads(request.body)
        content = data.get('content')
        if not content:
             return JsonResponse({'error': 'Content required'}, status=400)
        
        MemoryItem.objects.create(content=content, source="User Input")
        return JsonResponse({'status': 'success'})
    except Exception as e:
         return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def upload_file(request):
    """Upload a text file as memory."""
    if 'file' not in request.FILES:
         return JsonResponse({'error': 'No file uploaded'}, status=400)
    
    file = request.FILES['file']
    try:
        content = file.read().decode('utf-8')
        MemoryItem.objects.create(content=content, source=file.name)
        return JsonResponse({'status': 'success'})
    except Exception as e:
        return JsonResponse({'error': f"Error reading file: {str(e)}"}, status=500)

@require_http_methods(["GET"])
def get_memories(request):
    """List all memory items."""
    memories = list(MemoryItem.objects.all().values('id', 'content', 'source', 'created_at').order_by('-created_at'))
    return JsonResponse({'memories': memories})

@csrf_exempt
@require_http_methods(["DELETE"])
def delete_memory(request, memory_id):
    """Delete a memory item."""
    try:
        MemoryItem.objects.filter(id=memory_id).delete()
        return JsonResponse({'status': 'success'})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
