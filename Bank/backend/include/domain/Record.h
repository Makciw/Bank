#pragma once
#include <string>
#include <array>

enum class AccountType {
    Current,
    Settlement,
    Savings,
    Deposit
};

inline std::string account_type_to_string(AccountType t) {
    switch (t) {
        case AccountType::Current: return "current";
        case AccountType::Settlement: return "settlement";
        case AccountType::Savings: return "savings";
        case AccountType::Deposit: return "deposit";
    }
    return "current";
}

inline AccountType account_type_from_string(const std::string& s) {
    if (s == "settlement") return AccountType::Settlement;
    if (s == "savings") return AccountType::Savings;
    if (s == "deposit") return AccountType::Deposit;
    return AccountType::Current;
}

struct Record {
    int id = 0;
    std::string full_name;
    std::string account_no;
    std::string category;
    AccountType account_type = AccountType::Current;

    int start_month = 1;
    int term_months = 12;

    int year = 0;
    std::array<double, 12> months{};
};
