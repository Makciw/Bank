## Быстрый старт

```bash
docker compose down --volumes
docker compose up --build
```

# Sberbank DB App (React + C++ + PostgreSQL)

Минимально‑полное веб‑приложение под тему №47.

## Быстрый запуск (Docker)
Требуется установленный Docker + docker compose.

```bash
cd sberbank-app
docker compose up --build
```

Откроется:
- Frontend: http://localhost:5173
- Backend API: http://localhost:8080
- PostgreSQL: localhost:5432 (db: sberbank, user: sberbank, pass: sberbank)

### Демо‑пользователи
- admin / admin123  (роль admin)
- admin2 / admin2222 (роль admin)
- user / user1234    (роль user)

Также можно регистрировать новых пользователей (роль user) на странице входа.

## Что реализовано (пункты 1–8)
1) Создать запись — POST /api/records (admin)  
2) Показать содержимое — GET /api/records  
3) Вкладчики с вкладом >0 за месяц + общая сумма — GET /api/reports/month  
4) Отчёт ФИО + общая сумма — GET /api/reports/totals  
5) Печать отчёта — кнопка Print в UI (печать браузера)  
6) Добавить запись — тот же POST /api/records (admin)  
7) Удалить записи по № счетов — DELETE /api/records (admin)  
8) Изменить категорию по ФИО — PUT /api/records/category (admin)

## Примечания по безопасности
- Пароли хранятся как PBKDF2(SHA256) + соль (OpenSSL).
- Токены сессии случайные (OpenSSL RAND_bytes), хранятся в таблице sessions, проверяются по Authorization: Bearer <token>.
- SQL только параметризованный (pqxx exec_params).
- Роли: admin / user. Ограничения на изменение данных — только admin.

## Обновления
- Автогенерация номера счёта при добавлении записи.
- Регистрация пользователей (роль user).
- Управление пользователями (создание admin/user) в отдельной странице.
- Глобальные модальные окна ошибок.
- Пароль: 8–16 символов, только буквы/цифры.

## Если не запускается
- Убедись, что порты 5173 и 8080 свободны.
- Запусти с чистого состояния: `docker compose down --volumes`.
- Если в системе уже есть PostgreSQL на 5432 — это не мешает (в compose DB порт наружу не проброшен).
