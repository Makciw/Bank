#pragma once
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <iomanip>
#include <sstream>
#include <regex>
#include <string>
#include <vector>
#include "db/Db.h"
#include "db/UserRepo.h"
#include "db/SessionRepo.h"
#include "domain/User.h"

struct ServiceError : std::runtime_error {
    int status;
    ServiceError(int s, const std::string& m) : std::runtime_error(m), status(s) {}
};

class AuthService {
public:
    AuthService(Db db, UserRepo users, SessionRepo sessions, int ttl_hours)
        : db_(std::move(db)), users_(std::move(users)), sessions_(std::move(sessions)), ttl_hours_(ttl_hours) {}

    static bool valid_username(const std::string& u, std::string& why) {
        static const std::regex re("^[A-Za-z0-9._-]{3,32}$");
        if (!std::regex_match(u, re)) { why = "Логин: 3-32 символа, только буквы/цифры/._-"; return false; }
        return true;
    }

    static bool valid_password(const std::string& p, std::string& why) {
        if (p.size() < 8 || p.size() > 16) { why = "Пароль должен быть длиной 8-16 символов."; return false; }
        for (unsigned char ch : p) if (!std::isalnum(ch)) { why = "Пароль только буквы и цифры."; return false; }
        return true;
    }

    std::string login(const std::string& username, const std::string& password, std::string& role_out) {
        auto conn = db_.open();
        pqxx::work tx(conn);

        auto hash = users_.get_password_hash(tx, username);
        if (hash.empty() || !verify_password(password, hash)) throw ServiceError(401, "Неверный логин или пароль");

        auto u = users_.find_active_by_username(tx, username);
        role_out = u ? u->role : "user";

        if (hash.rfind("plain:", 0) == 0) {
            try {
                auto new_hash = pbkdf2_hash(password);
                tx.exec_params("UPDATE users SET password_hash=$1 WHERE username=$2", new_hash, username);
            } catch (...) {}
        }

        std::string token = random_token();
        sessions_.create_session(tx, token, u->id, ttl_hours_);
        tx.commit();
        return token;
    }

    void logout(const std::string& token) {
        auto conn = db_.open();
        pqxx::work tx(conn);
        sessions_.delete_session(tx, token);
        tx.commit();
    }

    void register_user(const std::string& username, const std::string& password) {
        std::string why;
        if (!valid_username(username, why)) throw ServiceError(400, why);
        if (!valid_password(password, why)) throw ServiceError(400, why);

        std::string hash = pbkdf2_hash(password);

        auto conn = db_.open();
        pqxx::work tx(conn);
        try {
            users_.create_user(tx, username, hash, "user");
            tx.commit();
        } catch (...) {
            tx.abort();
            throw ServiceError(409, "Такой логин уже существует");
        }
    }

    void create_user_admin(const UserCtx& me, const std::string& username, const std::string& password, const std::string& role) {
        if (!(role=="user" || role=="admin")) throw ServiceError(400, "role must be user/admin");

        if (role=="admin") {
            if (!me.is_superadmin()) throw ServiceError(403, "Только superadmin может добавлять администраторов");
        } else {
            if (!me.is_admin()) throw ServiceError(403, "Только администратор");
        }

        std::string why;
        if (!valid_username(username, why)) throw ServiceError(400, why);
        if (!valid_password(password, why)) throw ServiceError(400, why);

        std::string hash = pbkdf2_hash(password);

        auto conn = db_.open();
        pqxx::work tx(conn);
        try {
            users_.create_user(tx, username, hash, role);
            tx.commit();
        } catch (...) {
            tx.abort();
            throw ServiceError(409, "Такой логин уже существует");
        }
    }

    std::vector<User> list_users(const UserCtx& me) {
        if (!me.is_admin()) throw ServiceError(403, "Только администратор");
        auto conn = db_.open();
        pqxx::work tx(conn);
        auto res = users_.list_users(tx);
        tx.commit();
        return res;
    }


void delete_user(const UserCtx& me, int target_id) {
    if (!me.is_admin()) throw ServiceError(403, "Только администратор");
    if (target_id == me.id) throw ServiceError(400, "Нельзя удалить самого себя");
    auto conn = db_.open();
    pqxx::work tx(conn);
    auto target = users_.get_by_id(tx, target_id);
    if (!target) throw ServiceError(404, "Пользователь не найден");
    if (target->role == "superadmin") throw ServiceError(403, "Нельзя удалить superadmin");

    if (me.is_superadmin()) {
    } else {
        if (target->role != "user") throw ServiceError(403, "Админ может удалять только пользователей");
    }

    users_.delete_by_id(tx, target_id);
    
    try {
    } catch (...) {
    }
    tx.commit();
}


    std::optional<UserCtx> auth_by_token(const std::string& token) {
        if (token.empty()) return std::nullopt;
        auto conn = db_.open();
        pqxx::work tx(conn);
        auto u = sessions_.get_user_by_token(tx, token);
        tx.commit();
        return u;
    }

private:
    Db db_;
    UserRepo users_;
    SessionRepo sessions_;
    int ttl_hours_;

    static std::string to_hex(const unsigned char* data, size_t len) {
        std::ostringstream oss;
        for (size_t i=0;i<len;i++) oss<<std::hex<<std::setw(2)<<std::setfill('0')<<(int)data[i];
        return oss.str();
    }

    static std::vector<unsigned char> from_hex(const std::string& hex) {
        std::vector<unsigned char> out;
        out.reserve(hex.size()/2);
        for (size_t i=0;i+1<hex.size(); i+=2) {
            unsigned int b=0;
            std::stringstream ss;
            ss<<std::hex<<hex.substr(i,2);
            ss>>b;
            out.push_back((unsigned char)b);
        }
        return out;
    }

    static std::string random_token() {
        unsigned char buf[24];
        RAND_bytes(buf, sizeof(buf));
        return to_hex(buf, sizeof(buf));
    }

    static std::string pbkdf2_hash(const std::string& password) {
        const int iterations = 120000;
        unsigned char salt[16];
        if (RAND_bytes(salt, sizeof(salt)) != 1) throw std::runtime_error("RAND_bytes failed");

        unsigned char dk[32];
        if (PKCS5_PBKDF2_HMAC(password.c_str(), (int)password.size(),
                             salt, (int)sizeof(salt),
                             iterations, EVP_sha256(),
                             (int)sizeof(dk), dk) != 1) {
            throw std::runtime_error("PBKDF2 failed");
        }

        std::ostringstream oss;
        oss << "pbkdf2$sha256$" << iterations << "$" << to_hex(salt, sizeof(salt)) << "$" << to_hex(dk, sizeof(dk));
        return oss.str();
    }

    static bool pbkdf2_verify(const std::string& password, const std::string& stored) {
        if (stored.rfind("pbkdf2$", 0) != 0) return false;
        std::vector<std::string> parts;
        { std::stringstream ss(stored); std::string item; while (std::getline(ss, item, '$')) parts.push_back(item); }
        if (parts.size() != 5) return false;
        int iterations = std::stoi(parts[2]);
        auto salt = from_hex(parts[3]);
        auto dk_stored = from_hex(parts[4]);

        std::vector<unsigned char> dk(dk_stored.size());
        if (PKCS5_PBKDF2_HMAC(password.c_str(), (int)password.size(),
                             salt.data(), (int)salt.size(),
                             iterations, EVP_sha256(),
                             (int)dk.size(), dk.data()) != 1) return false;
        return dk == dk_stored;
    }

    static bool verify_password(const std::string& password, const std::string& stored) {
        if (stored.rfind("plain:", 0) == 0) return stored.substr(6) == password;
        return pbkdf2_verify(password, stored);
    }
};
