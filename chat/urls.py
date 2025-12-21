from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('api/models/', views.get_models, name='get_models'),
    path('api/chat/', views.chat, name='chat'),
    path('api/sessions/', views.create_session, name='create_session'), # POST for create
    # Note: We need a separate path or method check for get_sessions if we want same URL? 
    # views.create_session is strictly POST. views.get_sessions is GET.
    # We can't map same URL to two views unless we wrap them or use a single view.
    # Let's use specific paths to avoid conflict or use a wrapper.
    # Actually, simplest is:
    path('api/sessions/create/', views.create_session, name='create_session'),
    path('api/sessions/list/', views.get_sessions, name='get_sessions'),
    path('api/sessions/<int:session_id>/messages/', views.get_session_messages, name='get_session_messages'),
    path('api/sessions/<int:session_id>/delete/', views.delete_session, name='delete_session'),
    
    path('api/memory/add/', views.add_memory, name='add_memory'),
    path('api/memory/upload/', views.upload_file, name='upload_file'),
    path('api/memory/', views.get_memories, name='get_memories'),
    path('api/memory/<int:memory_id>/', views.delete_memory, name='delete_memory'),
]
