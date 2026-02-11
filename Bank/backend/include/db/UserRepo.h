#pragma once
#include <pqxx/pqxx>
#include <optional>
#include <string>
#include <vector>
#include "domain/User.h"

class UserRepo {
public:
    std::optional<User> find_active_by_username(pqxx::work& tx, const std::string& username) const {
        auto r = tx.exec_params("SELECT id, username, role, is_active, password_hash "
                                "FROM users WHERE username=$1 AND is_active=TRUE", username);
        if (r.empty()) return std::nullopt;
        User u;
        u.id = r[0]["id"].as<int>();
        u.username = r[0]["username"].as<std::string>();
        u.role = r[0]["role"].as<std::string>();
        u.is_active = r[0]["is_active"].as<bool>();
        return u;
    }

    std::string get_password_hash(pqxx::work& tx, const std::string& username) const {
        auto r = tx.exec_params("SELECT password_hash FROM users WHERE username=$1 AND is_active=TRUE", username);
        if (r.empty()) return "";
        return r[0]["password_hash"].as<std::string>();
    }

    void create_user(pqxx::work& tx, const std::string& username, const std::string& pass_hash, const std::string& role) const {
        tx.exec_params("INSERT INTO users(username, password_hash, role) VALUES($1,$2,$3)", username, pass_hash, role);
    }

    std::vector<User> list_users(pqxx::work& tx) const {
        auto r = tx.exec("SELECT id, username, role, is_active FROM users ORDER BY id");
        std::vector<User> out;
        out.reserve(r.size());
        for (auto row : r) {
            User u;
            u.id = row["id"].as<int>();
            u.username = row["username"].as<std::string>();
            u.role = row["role"].as<std::string>();
            u.is_active = row["is_active"].as<bool>();
            out.push_back(std::move(u));
        }
        return out;
    }


std::optional<User> get_by_id(pqxx::work& tx, int id) const {
    auto r = tx.exec_params("SELECT id, username, role, is_active FROM users WHERE id=$1", id);
    if (r.empty()) return std::nullopt;
    User u;
    u.id = r[0]["id"].as<int>();
    u.username = r[0]["username"].as<std::string>();
    u.role = r[0]["role"].as<std::string>();
    u.is_active = r[0]["is_active"].as<bool>();
    return u;
}

void delete_by_id(pqxx::work& tx, int id) const {
    tx.exec_params("DELETE FROM users WHERE id=$1", id);
}

};
