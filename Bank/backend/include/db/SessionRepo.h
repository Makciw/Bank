#pragma once
#include <pqxx/pqxx>
#include <optional>
#include <string>
#include "domain/User.h"

class SessionRepo {
public:
    void create_session(pqxx::work& tx, const std::string& token, int user_id, int ttl_hours) const {
        tx.exec_params(
            "INSERT INTO sessions(token, user_id, expires_at) "
            "VALUES($1,$2, NOW() + ($3 || ' hours')::interval)",
            token, user_id, ttl_hours
        );
    }

    void delete_session(pqxx::work& tx, const std::string& token) const {
        tx.exec_params("DELETE FROM sessions WHERE token=$1", token);
    }

    std::optional<UserCtx> get_user_by_token(pqxx::work& tx, const std::string& token) const {
        auto r = tx.exec_params(
            "SELECT u.id, u.username, u.role "
            "FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token=$1 AND s.expires_at > NOW() AND u.is_active=TRUE",
            token
        );
        if (r.empty()) return std::nullopt;
        UserCtx u;
        u.id = r[0]["id"].as<int>();
        u.username = r[0]["username"].as<std::string>();
        u.role = r[0]["role"].as<std::string>();
        return u;
    }
};
