#!/bin/bash
# Find and kill the uvicorn server running the api.main:app
PID=$(pgrep -f "uvicorn api.main:app")
if [ -n "$PID" ]; then
    echo "Stopping API server (PID: $PID)..."
    kill $PID
    echo "API server stopped."
else
    echo "API server is not running."
fi
