# Local LLM Chat

A Django chat interface for local Ollama models: run private, self-hosted conversations from your desktop or phone on the same network.

## Use cases

- Chat with local models without sending data to a cloud provider
- Compare models by switching between them in one UI

## Features

- Persistent chat history
- Dynamic model list from Ollama
- Responsive mobile UI
- Login page
- Windows auto-start (`install_startup.ps1`)

## Tech stack

Python, Django, Ollama, vanilla JS

## Getting started

```bash
ollama serve   # with at least one model pulled, e.g. ollama pull llama3
python -m venv .venv && source .venv/bin/activate
pip install django requests
python manage.py migrate
python manage.py runserver   # http://127.0.0.1:8000
```

## Usage

Open http://127.0.0.1:8000, log in, choose a model and chat.

## Project structure

- `ollama_chat/`: settings
- `chat/`: models, Ollama service, views, templates, `static/js/app.js`

## Status

Personal project.
