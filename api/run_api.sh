#!/bin/bash
# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
WORKSPACE_DIR="$( cd "$SCRIPT_DIR/.." && pwd )"

cd "$WORKSPACE_DIR"

# Check if virtual environment exists
if [ ! -d "api/venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv --without-pip api/venv
    source api/venv/bin/activate
    echo "Installing pip inside virtual environment..."
    curl -sS https://bootstrap.pypa.io/get-pip.py | python3
else
    source api/venv/bin/activate
fi

# Upgrade pip and install requirements
echo "Installing/updating dependencies..."
pip install --upgrade pip
pip install -r api/requirements.txt

# Run the FastAPI server
echo "Starting FastAPI server on http://127.0.0.1:8000..."
python3 -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
