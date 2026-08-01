FROM python:3.10-slim

WORKDIR /app

# Instalar dependencias de sistema para XGBoost y Pandas
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# El pipeline se puede ejecutar como un script o como un worker.
# Por defecto lo dejamos en modo espera para ser ejecutado via docker exec o scheduler interno.
CMD ["python", "pipeline.py"]
