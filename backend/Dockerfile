# Python 3.11 wala taiyaar mahaul
FROM python:3.11-slim

# Dabbe ke andar kaam ki jagah
WORKDIR /app

# Pehle library ki list, phir install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Ab pura backend code dabbe me
COPY . .

# Backend 8000 number par chalega
EXPOSE 8000

# Dabba khulte hi server shuru
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]