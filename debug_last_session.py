import os
import django
import sys

sys.path.append(r'd:\project\ollama')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ollama_chat.settings')
django.setup()

from chat.models import ChatSession, ChatMessage

try:
    with open(r'd:\project\ollama\last_session_debug.txt', 'w', encoding='utf-8') as f:
        last_session = ChatSession.objects.order_by('-updated_at').first()
        if not last_session:
            f.write("No sessions found.\n")
        else:
            f.write(f"Session ID: {last_session.id}\n")
            f.write(f"Title: {last_session.title}\n")
            f.write(f"Created: {last_session.created_at}\n")
            f.write(f"Updated: {last_session.updated_at}\n")
            f.write("-" * 20 + "\n")
            messages = last_session.messages.all().order_by('created_at')
            f.write(f"Message Count: {messages.count()}\n")
            for msg in messages:
                f.write(f"[{msg.created_at}] {msg.role}: {msg.content}\n")
    print("Dumped last session to last_session_debug.txt")
except Exception as e:
    print(f"Error: {e}")
