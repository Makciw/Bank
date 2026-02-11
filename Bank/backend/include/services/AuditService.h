#pragma once
#include <string>
#include <vector>
#include "db/Db.h"
#include "db/AuditRepo.h"
#include "services/AuthService.h"

// Сервис аудита: только чтение (просмотр) + добавление событий из других сервисов
class AuditService {
public:
    AuditService(Db db, AuditRepo repo) : db_(std::move(db)), repo_(std::move(repo)) {}

    void log(int actor_user_id, const std::string& action, const std::string& details) {
        auto conn = db_.open();
        pqxx::work tx(conn);
        repo_.add(tx, actor_user_id, action, details);
        tx.commit();
    }

    std::vector<AuditRow> list_last(const UserCtx& me, int limit) {
        if (!me.is_admin()) throw std::runtime_error("Forbidden");
        auto conn = db_.open();
        pqxx::work tx(conn);
        return repo_.last(tx, limit);
    }

private:
    Db db_;
    AuditRepo repo_;
};
