#pragma once
#include <string>

struct User {
    int id = 0;
    std::string username;
    std::string role;
    bool is_active = true;
};

struct UserCtx {
    int id = 0;
    std::string username;
    std::string role;

    bool is_superadmin() const { return role == "superadmin"; }
    bool is_admin() const { return role == "admin" || role == "superadmin"; }
};
