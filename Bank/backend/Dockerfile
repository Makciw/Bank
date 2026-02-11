FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential cmake pkg-config \
    libpqxx-dev libpq-dev \
    libssl-dev \
    libboost-all-dev \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .
RUN rm -rf build && cmake -S . -B build && cmake --build build -j

EXPOSE 8080
CMD ["./build/sberbank_backend"]
