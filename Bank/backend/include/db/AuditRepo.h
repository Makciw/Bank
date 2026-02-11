#pragma once
#include <pqxx/pqxx>
#include <string>
#include <vector>

struct AuditRow {
    int id{};
    std::string created_at;
    int actor_user_id{};
    std::string actor_username;
    std::string action;
    std::string details;
};

class AuditRepo {
public:
    void add(pqxx::work& tx, int actor_user_id, const std::string& action, const std::string& details) const {
        tx.exec_params(
            "INSERT INTO audit_log(actor_user_id, action, details) VALUES ($1,$2,$3)",
            actor_user_id, action, details
        );
    }

    std::vector<AuditRow> last(pqxx::work& tx, int limit) const {
        auto r = tx.exec_params(
            "SELECT a.id, a.created_at::text, COALESCE(a.actor_user_id,0) as actor_user_id,"
            " COALESCE(u.username,'') as actor_username,"
            " a.action, a.details"
            " FROM audit_log a"
            " LEFT JOIN users u ON u.id = a.actor_user_id"
            " ORDER BY a.created_at DESC, a.id DESC"
            " LIMIT $1",
            limit
        );
        std::vector<AuditRow> out;
        out.reserve(r.size());
        for (auto row : r) {
            AuditRow a;
            a.id = row["id"].as<int>();
            a.created_at = row["created_at"].as<std::string>();
            a.actor_user_id = row["actor_user_id"].as<int>();
            a.actor_username = row["actor_username"].as<std::string>();
            a.action = row["action"].as<std::string>();
            a.details = row["details"].as<std::string>();
            out.push_back(std::move(a));
        }
        return out;
    }
};
