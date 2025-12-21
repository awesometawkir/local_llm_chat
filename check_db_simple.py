import os
import django
import sys

# Setup Django
sys.path.append(r'd:\project\ollama')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ollama_chat.settings')
django.setup()

from chat.models import ChatSession, ChatMessage, MemoryItem

# Write to file directly
output_path = r'd:\project\ollama\db_status.txt'
try:
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write("=== DB STATUS START ===\n")
        
        # Sessions
        s_count = ChatSession.objects.count()
        f.write(f"Sessions Count: {s_count}\n")
        if s_count > 0:
            last_s = ChatSession.objects.last()
            f.write(f"Last Session: {last_s.title} (ID: {last_s.id})\n")
            f.write(f"Last Session Msg Count: {last_s.messages.count()}\n")

        # Memories
        m_count = MemoryItem.objects.count()
        f.write(f"Memories Count: {m_count}\n")
        for m in MemoryItem.objects.order_by('-created_at')[:5]:
            safe_content = m.content[:50].replace('\n', ' ')
            f.write(f" - Memory: {safe_content} (Source: {m.source})\n")
            
        f.write("=== DB STATUS END ===\n")
    print("Successfully wrote to db_status.txt")
except Exception as e:
    print(f"Failed to write: {e}")
