#pragma once
#include <pqxx/pqxx>
#include <string>

struct Db {
    std::string url;
    explicit Db(std::string u) : url(std::move(u)) {}
    pqxx::connection open() const { return pqxx::connection(url); }
};
