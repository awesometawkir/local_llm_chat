document.addEventListener('DOMContentLoaded', () => {
    const modelList = document.getElementById('model-list');
    const chatContainer = document.getElementById('chat-container');
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const currentModelName = document.getElementById('current-model-name');
    const emptyState = document.getElementById('empty-state');
    const sendBtn = document.getElementById('send-btn');
    const menuBtn = document.getElementById('menu-btn');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('mobile-backdrop');

    let currentModel = null;
    let isGenerating = false;
    let conversationHistory = [];
    let currentSessionId = null;

    // Elements
    const sessionList = document.getElementById('session-list');
    const newChatBtn = document.getElementById('new-chat-btn');

    // Sidebar toggle (Mobile)
    function toggleSidebar() {
        const isClosed = sidebar.classList.contains('-translate-x-full');
        if (isClosed) {
            sidebar.classList.remove('-translate-x-full');
            backdrop.classList.remove('hidden');
        } else {
            sidebar.classList.add('-translate-x-full');
            backdrop.classList.add('hidden');
        }
    }

    menuBtn.addEventListener('click', toggleSidebar);
    if(backdrop) backdrop.addEventListener('click', toggleSidebar);

    // New Chat
    newChatBtn.addEventListener('click', createNewChat);

    async function createNewChat() {
        currentSessionId = null;
        conversationHistory = [];
        chatContainer.innerHTML = '';
        chatContainer.appendChild(emptyState);
        emptyState.classList.remove('hidden');
        
        // Deselect history items
        document.querySelectorAll('#session-list button').forEach(b => b.classList.remove('bg-gray-700'));
        
        // Close sidebar on mobile
        if (window.innerWidth < 768) {
             const sidebar = document.getElementById('sidebar');
             const backdrop = document.getElementById('mobile-backdrop');
             
             if (sidebar) sidebar.classList.add('-translate-x-full');
             if (backdrop) backdrop.classList.add('hidden');
        }
        
        // Optional: Call API to create session immediately OR wait for first message.
        // Waiting for first message is cleaner UI (no empty "New Chat" entries).
    }

    // Fetch Sessions
    async function fetchSessions() {
        try {
            const res = await fetch('/api/sessions/list/');
            if (!res.ok) throw new Error("Failed to fetch sessions");
            const data = await res.json();
            sessionList.innerHTML = '';
            
            if (data.sessions && data.sessions.length > 0) {
                // Determine which session to load
                const mostRecentId = data.sessions[0].id;
                let activeId = currentSessionId || mostRecentId;

                data.sessions.forEach(session => {
                    const btn = document.createElement('div'); // Changed to div to contain button + delete icon
                    btn.className = 'w-full text-left px-3 py-2 rounded-lg hover:bg-gray-700/50 text-sm text-gray-300 transition-colors flex items-center justify-between group cursor-pointer';
                    
                    // Highlight logic
                    if (session.id === activeId) btn.classList.add('bg-gray-700');

                    btn.innerHTML = `
                        <div class="flex items-center gap-2 overflow-hidden flex-1" onclick="loadSession(${session.id})">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4 text-gray-500 flex-shrink-0">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" />
                            </svg>
                            <span class="truncate">${session.title}</span>
                        </div>
                        <button onclick="deleteSession(${session.id}, event)" class="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 text-gray-500 transition-opacity">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
                              <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                            </svg>
                        </button>
                    `;
                    // btn.addEventListener('click', () => loadSession(session.id)); // handled in HTML
                    sessionList.appendChild(btn);
                });
                
                // If we have no current session, or our current session is not in the list (e.g. fresh load), 
                // load the most recent one.
                if (!currentSessionId) {
                     console.log("Initial load: Loading session", activeId);
                     loadSession(activeId);
                }
                
            } else {
                 sessionList.innerHTML = '<div class="px-3 py-2 text-xs text-gray-500 italic">No history yet.</div>';
                 // If no history, we are in "New Chat" mode by default.
            }
        } catch(e) { console.error('Error fetching sessions:', e); }
    }

    // Expose loadSession to window for inline onclick
    window.loadSession = loadSession;

    async function loadSession(id) {
        if (isGenerating) return;
        currentSessionId = id;
        console.log("Loading Session ID:", id);
        
        // Update UI Active State
        document.querySelectorAll('#session-list button').forEach(b => {
             // Simple hack: We don't have ID on the button element easily reachable without re-rendering or custom attribute.
             // Let's just re-fetch sessions to update highlighting is weird.
             // Better: add data-id to buttons.
             b.classList.remove('bg-gray-700');
        });
        // We really should just re-render list or add data attributes. 
        // For efficiency, I'll rely on the next fetchSessions call to highlight, 
        // OR add a quick visual update if I add data-id. 
        // Let's keep it simple: Re-fetching is cheap enough here or we trust the user clicked it.
        
        // Fetch Messages
        try {
            const res = await fetch(`/api/sessions/${id}/messages/`);
            const data = await res.json();
            
            chatContainer.innerHTML = ''; // Clear current view
            emptyState.classList.add('hidden');
            conversationHistory = []; // Rebuild local history (though backend is source of truth now)
            
            if (data.messages && data.messages.length > 0) {
                data.messages.forEach(msg => {
                    // Populate local history for context if needed (backend handles it now though)
                    conversationHistory.push({ role: msg.role, content: msg.content });
                    
                    // Render message
                    const div = appendMessage(msg.role, '');
                    const contentDiv = div.querySelector('.message-content');
                    contentDiv.innerHTML = marked.parse(msg.content);
                    contentDiv.querySelectorAll('pre code').forEach((block) => hljs.highlightElement(block));
                });
                scrollToBottom();
            } else {
                // Empty session?
                emptyState.classList.remove('hidden');
            }
             
             if (window.innerWidth < 768) {
                 sidebar.classList.add('-translate-x-full');
                 const backdrop = document.getElementById('mobile-backdrop');
                 if(backdrop) backdrop.classList.add('hidden');
             }
             
         } catch(e) { console.error("Error loading session:", e); }
    }

    // Auto-resize textarea
    userInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        if (this.value === '') this.style.height = 'auto';
    });

    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!isGenerating) chatForm.dispatchEvent(new Event('submit'));
        }
    });

    // Fetch Models
    async function fetchModels() {
        try {
            modelList.innerHTML = '<div class="p-4 text-xs text-gray-400 italic">Scanning for models...</div>';
            
            const response = await fetch('/api/models/');
            if (!response.ok) throw new Error("Server Error");
            
            const data = await response.json();
            
            modelList.innerHTML = ''; // Clear placeholder

            if (data.models && data.models.length > 0) {
                data.models.forEach((model, index) => {
                    const btn = document.createElement('button');
                    btn.className = `w-full text-left p-3 rounded-xl transition-all duration-200 hover:bg-gray-700/50 flex items-center space-x-3 group border border-transparent hover:border-gray-600/30 ${index === 0 ? 'bg-indigo-600/10 border-indigo-500/20' : ''}`;
                    
                    const name = model.name.split(':')[0]; // Simplify name if needed
                    
                    btn.innerHTML = `
                        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white shadow-lg">
                            ${name.substring(0, 2).toUpperCase()}
                        </div>
                        <div class="flex-1 min-w-0">
                            <p class="text-sm font-medium text-gray-200 truncate group-hover:text-white transition-colors">${model.name}</p>
                            <p class="text-[10px] text-gray-500 truncate">${(model.size / 1024 / 1024 / 1024).toFixed(1)} GB</p>
                        </div>
                    `;
                    
                    btn.addEventListener('click', () => selectModel(model.name, btn));
                    modelList.appendChild(btn);

                    // Auto-select first
                    if (index === 0) selectModel(model.name, btn);
                });
            } else {
                 showModelError("No models found. is Ollama running?");
            }
        } catch (error) {
            console.error('Error fetching models:', error);
            showModelError("Failed to connect to Ollama.");
        }
    }
    
    function showModelError(msg) {
        modelList.innerHTML = `
            <div class="p-4 flex flex-col items-center justify-center gap-2">
                <p class="text-xs text-red-400 text-center">${msg}</p>
                <button onclick="location.reload()" class="text-xs bg-gray-700 hover:bg-gray-600 px-3 py-1 rounded text-white transition-colors">
                    Retry Connection
                </button>
            </div>
        `;
    }

    function selectModel(modelName, btnElement) {
        currentModel = modelName;
        currentModelName.textContent = modelName;
        conversationHistory = []; // Reset history for new model
        chatContainer.innerHTML = ''; 
        // Reset to empty state if needed or just clear messages
        // Actually, let's keep the empty state div if we clear everything
        chatContainer.appendChild(emptyState);
        emptyState.classList.remove('hidden');
        
        // Update functionality
        document.querySelectorAll('#model-list button').forEach(b => {
             b.classList.remove('bg-indigo-600/10', 'border-indigo-500/20');
        });
        if(btnElement) btnElement.classList.add('bg-indigo-600/10', 'border-indigo-500/20');
        
        // Hide sidebar on mobile selection
        if (window.innerWidth < 768) {
            sidebar.classList.add('-translate-x-full');
            if(backdrop) backdrop.classList.add('hidden');
        }
    }

    // Chat Logic
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const message = userInput.value.trim();
        if (!message || !currentModel || isGenerating) return;

        // Ensure we have a Session ID
        if (!currentSessionId) {
            try {
                const res = await fetch('/api/sessions/create/', { method: 'POST' });
                const data = await res.json();
                currentSessionId = data.id;
                // Optional: Update URL or UI title? 
                // We'll let the auto-refresh (fetchSessions) handle the title update later.
            } catch (err) {
                console.error("Failed to create session:", err);
                alert("Error starting chat. Please try again.");
                return;
            }
        }

        // UI Updates
        userInput.value = '';
        userInput.style.height = 'auto';
        emptyState.classList.add('hidden');
        isGenerating = true;
        sendBtn.disabled = true;

        // Add User Message
        appendMessage('user', message);
        conversationHistory.push({ role: 'user', content: message });

        // Add AI Placeholder
        const aiMessageDiv = appendMessage('ai', '');
        const aiContentDiv = aiMessageDiv.querySelector('.message-content');
        
        // Create Loading Spinner
        aiContentDiv.innerHTML = '<div class="flex space-x-1 h-6 items-center"><div class="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div><div class="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-75"></div><div class="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-150"></div></div>';

        let fullResponse = "";

        try {
            const response = await fetch('/api/chat/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: currentModel,
                    messages: conversationHistory,
                    session_id: currentSessionId
                }),
            });

            if (!response.ok) throw new Error('Network error');

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            // Clear loading spinner
            aiContentDiv.innerHTML = ''; 

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                // Handle NDJSON (chunks separated by newlines)
                const lines = chunk.split('\n');
                
                for (const line of lines) {
                    if (!line.trim()) continue;
                    try {
                        const json = JSON.parse(line);
                        if (json.message && json.message.content) {
                            const content = json.message.content;
                            fullResponse += content;
                            
                           // Render Markdown with Cursor inline
                            // Trick: Append a marker, parse, then replace marker with cursor span
                           
                            // Simpler approach that usually works for Markdown:
                            // The result of marked.parse usually ends with </tag>\n
                            // We can inject the cursor before the last closing tag.
                            
                            let rendered = marked.parse(fullResponse);
                            const lastCloseTagIndex = rendered.lastIndexOf('</');
                            if (lastCloseTagIndex !== -1) {
                                rendered = rendered.substring(0, lastCloseTagIndex) + '<span class="typing-cursor"></span>' + rendered.substring(lastCloseTagIndex);
                            } else {
                                rendered += '<span class="typing-cursor"></span>';
                            }

                            aiContentDiv.innerHTML = rendered;
                            
                            // Syntax Highlight
                            aiContentDiv.querySelectorAll('pre code').forEach((block) => {
                                hljs.highlightElement(block);
                            });
                            
                            scrollToBottom();
                        }
                        if (json.error) {
                            aiContentDiv.innerHTML += `<p class="text-red-400 mt-2">Error: ${json.error}</p>`;
                        }
                    } catch (e) {
                         console.error("Error parsing chunk", e);
                    }
                }
            }
            
            // Add AI response to history
            conversationHistory.push({ role: 'assistant', content: fullResponse });
            
            // Refresh sidebar to show updated title or new session
            // Small delay to ensure DB write finished
            setTimeout(fetchSessions, 1000);

        } catch (error) {
             aiContentDiv.innerHTML += `<p class="text-red-400 mt-2">Error: ${error.message}</p>`;
        } finally {
            isGenerating = false;
            sendBtn.disabled = false;
            // Remove cursor by re-rendering one last time without it
            if (aiContentDiv) {
                 aiContentDiv.innerHTML = marked.parse(fullResponse);
                 aiContentDiv.querySelectorAll('pre code').forEach((block) => hljs.highlightElement(block));
            }
            scrollToBottom();
            // Focus back on input
            if (window.innerWidth > 768) userInput.focus();
        }
    });

    function appendMessage(role, text) {
        const div = document.createElement('div');
        div.className = `flex w-full ${role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`;
        
        const isUser = role === 'user';
        
        div.innerHTML = `
            <div class="max-w-[85%] md:max-w-[70%] flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}">
                <div class="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${isUser ? 'bg-indigo-600' : 'bg-emerald-600'} shadow-md">
                    ${isUser ? 
                        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-5 text-white"><path fill-rule="evenodd" d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z" clip-rule="evenodd" /></svg>' : 
                        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-5 text-white"><path fill-rule="evenodd" d="M9.315 7.584C12.195 3.883 16.695 1.5 21.75 1.5a.75.75 0 0 1 .75.75c0 5.056-2.383 9.555-6.084 12.436A6.75 6.75 0 0 1 9.75 22.5a.75.75 0 0 1-.75-.75v-4.131A15.838 15.838 0 0 1 6.382 15H2.25a.75.75 0 0 1-.75-.75 6.75 6.75 0 0 1 7.815-6.666ZM15 6.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z" clip-rule="evenodd" /><path d="M5.26 17.242a.75.75 0 1 0-.897-1.203 5.243 5.243 0 0 0-2.05 5.022.75.75 0 0 0 .625.627 5.243 5.243 0 0 0 2.322-4.446Z" /></svg>'
                    }
                </div>
                <div class="message-content prose prose-invert prose-p:leading-relaxed prose-pre:p-0 min-w-0 ${isUser ? 'bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 shadow-lg' : 'bg-gray-800/80 backdrop-blur-sm text-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-lg border border-gray-700/50 text-left'}">
                    ${text}
                </div>
            </div>
        `;
        
        chatContainer.appendChild(div);
        scrollToBottom();
        return div;
    }

    function scrollToBottom() {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    // --- Memory Management ---
    
    // Elements
    const memoryList = document.getElementById('memory-list');
    const addTextBtn = document.getElementById('add-text-btn');
    const fileUpload = document.getElementById('file-upload');
    
    addTextBtn.addEventListener('click', async () => {
        const text = prompt("Enter a fact or note for the AI to remember:");
        if (text) {
            try {
                await fetch('/api/memory/add/', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ content: text })
                });
                fetchMemories();
                // alert("Memory added!");
            } catch(e) { console.error(e); alert("Failed to add memory"); }
        }
    });
    
    fileUpload.addEventListener('change', async (e) => {
        if (e.target.files.length > 0) {
            const formData = new FormData();
            formData.append('file', e.target.files[0]);
            
            try {
                const btn = addTextBtn.parentElement.querySelector('label');
                const oldText = btn.innerHTML;
                btn.innerHTML = 'Uploading...';
                
                await fetch('/api/memory/upload/', {
                    method: 'POST',
                    body: formData
                });
                fetchMemories();
                
                btn.innerHTML = oldText;
            } catch(e) { console.error(e); alert("Failed to upload file"); }
        }
    });
    
    async function fetchMemories() {
        if (!memoryList) return;
        try {
            const res = await fetch('/api/memory/');
            const data = await res.json();
            memoryList.innerHTML = '';
            
            if (data.memories && data.memories.length > 0) {
                data.memories.forEach(mem => {
                    const div = document.createElement('div');
                    div.className = 'group flex items-start gap-2 bg-gray-800/50 p-2 rounded text-xs text-gray-300 hover:bg-gray-800 transition-colors border border-transparent hover:border-gray-700';
                    div.innerHTML = `
                        <div class="flex-1 truncate">
                            <span class="font-bold text-indigo-400 block text-[10px] uppercase">${mem.source}</span>
                            <span title="${mem.content}">${mem.content.substring(0, 50)}${mem.content.length > 50 ? '...' : ''}</span>
                        </div>
                        <button class="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-1" onclick="deleteMemory(${mem.id})">
                             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-3 h-3">
                               <path fill-rule="evenodd" d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z" clip-rule="evenodd" />
                             </svg>
                        </button>
                    `;
                    memoryList.appendChild(div);
                });
            } else {
                 memoryList.innerHTML = '<div class="px-2 py-1 text-[10px] text-gray-500 italic">No memories yet.</div>';
            }
        } catch(e) { console.error(e); }
    }
    
    // Global scope for onclick
    window.deleteMemory = async (id) => {
        if(confirm("Forget this memory?")) {
             try {
                await fetch(`/api/memory/${id}/`, { method: 'DELETE' });
                fetchMemories();
            } catch(e) { console.error(e); }
        }
    };

    // Init
    fetchModels();
    fetchSessions(); // Load history
    fetchMemories();
            // Fetch Memories
    async function fetchMemories() {
        try {
            const res = await fetch('/api/memory/');
            const data = await res.json();
            
            memoryList.innerHTML = '';
            
            if (data.memories.length > 0) {
                data.memories.forEach(mem => {
                   const item = document.createElement('div');
                   item.className = 'group flex items-start justify-between bg-gray-800/50 p-2 rounded-lg border border-gray-700 hover:border-indigo-500/30 transition-colors text-xs text-gray-300';
                   const isFile = mem.source !== 'User Input';
                   
                   item.innerHTML = `
                        <div class="flex-1 min-w-0 pr-2">
                             <div class="font-semibold text-indigo-400 flex items-center gap-1">
                                ${isFile ? '<svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" /></svg>' : '<svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" /></svg>'}
                                <span class="truncate">${mem.source}</span>
                             </div>
                             <p class="truncate mt-1 opacity-70" title="${mem.content}">${mem.content}</p>
                        </div>
                        <button class="text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity" onclick="deleteMemory(${mem.id})">
                             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-3 h-3">
                               <path fill-rule="evenodd" d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.1499.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149-.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z" clip-rule="evenodd" />
                             </svg>
                        </button>
                   `;
                   memoryList.appendChild(item);
                });
            } else {
                 memoryList.innerHTML = '<div class="text-xs text-gray-500 text-center py-4">No knowledge yet.</div>';
            }

        } catch(e) { console.error(e); }
    }

    // Expose delete to window
    window.deleteMemory = async (id) => {
        if (!confirm("Delete this memory item?")) return;
        try {
            const res = await fetch(`/api/memory/${id}/`, { method: 'DELETE' });
            if (res.ok) fetchMemories();
        } catch(e) { console.error(e); }
    };
    
    window.deleteSession = async (id, event) => {
        event.stopPropagation(); // Prevent loading the session
        if (!confirm("Delete this conversation?")) return;
        try {
            const res = await fetch(`/api/sessions/${id}/delete/`, { method: 'DELETE' });
            if (res.ok) {
                if (currentSessionId === id) {
                    currentSessionId = null;
                    chatContainer.innerHTML = '';
                    emptyState.classList.remove('hidden');
                }
                fetchSessions();
            }
        } catch(e) { console.error(e); }
    };

    // Simple Toast
    function showToast(msg, isError=false) {
        const div = document.createElement('div');
        div.className = `fixed bottom-4 right-4 ${isError ? 'bg-red-500' : 'bg-emerald-500'} text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium animate-in fade-in slide-in-from-bottom-5`;
        div.textContent = msg;
        document.body.appendChild(div);
        setTimeout(() => div.remove(), 3000);
    }

});
