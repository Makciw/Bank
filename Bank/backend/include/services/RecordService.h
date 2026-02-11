#pragma once
#include <string>
#include <vector>
#include <sstream>
#include <cctype>
#include <boost/property_tree/ptree.hpp>
#include "db/Db.h"
#include "db/RecordRepo.h"
#include "db/AuditRepo.h"
#include "domain/Record.h"
#include "services/AuthService.h"


struct InterestInfo {
    double annual_rate = 0.0;
    bool early_withdrawal = false;
    std::array<double, 12> monthly_interest{};
    double total_interest = 0.0;
};

inline InterestInfo calc_interest(const Record& r) {
    InterestInfo info;
    double rate = 0.0;

    if (r.account_type == AccountType::Current || r.account_type == AccountType::Settlement) {
        rate = 0.0;
    } else if (r.account_type == AccountType::Savings) {
        rate = 0.03;
    } else if (r.account_type == AccountType::Deposit) {
        rate = 0.06;
        int start = std::max(1, r.start_month);
        int end = std::min(12, start + std::max(1, r.term_months) - 1);
        for (int i = start; i < end; i++) {
            double prev = r.months[i-1];
            double cur  = r.months[i];
            if (cur + 1e-9 < prev) { info.early_withdrawal = true; break; }
        }
        if (info.early_withdrawal) rate = 0.001;
    }

    info.annual_rate = rate;
    for (int i=0;i<12;i++) {
        double bal = r.months[i];
        double mi = bal * rate / 12.0;
        info.monthly_interest[i] = mi;
        info.total_interest += mi;
    }
    return info;
}

class RecordService {
public:
    RecordService(Db db, RecordRepo repo, AuditRepo audit) : db_(std::move(db)), repo_(std::move(repo)), audit_(std::move(audit)) {}

    std::vector<Record> list(const UserCtx& me, int year) {
        (void)me;
        auto conn = db_.open();
        pqxx::work tx(conn);
        auto items = repo_.list_by_year(tx, year);
        tx.commit();
        return items;
    }

    
    Record get_one(const UserCtx& me, const std::string& account_no, int year) {
        (void)me;
        auto conn = db_.open();
        pqxx::work tx(conn);
        Record r = repo_.get_by_account(tx, account_no, year);
        tx.commit();
        return r;
    }

std::string add(const UserCtx& me, Record rec) {
        if (!me.is_admin()) throw ServiceError(403, "Только администратор может добавлять клиентов");
        if (rec.full_name.empty()) throw ServiceError(400, "ФИО не должно быть пустым");
        if (rec.category.empty()) throw ServiceError(400, "Категория не должна быть пустой");
        if (rec.year <= 0) throw ServiceError(400, "Неверный год");

        auto conn = db_.open();
        pqxx::work tx(conn);
        repo_.insert(tx, rec);
        audit_.add(tx, me.id, "record.create", "Создан клиент: " + rec.full_name + " (" + rec.account_no + ")");
        tx.commit();
        return rec.account_no;
    }

    int remove_by_accounts(const UserCtx& me, const std::vector<std::string>& accs) {
        if (!me.is_admin()) throw ServiceError(403, "Только администратор может удалять");
        auto conn = db_.open();
        pqxx::work tx(conn);
        int del = repo_.delete_by_accounts(tx, accs);
        tx.commit();
        return del;
    }

    int update_category(const UserCtx& me, const std::string& fio, const std::string& cat) {
        if (!me.is_admin()) throw ServiceError(403, "Только администратор может менять категорию");
        auto conn = db_.open();
        pqxx::work tx(conn);
        int upd = repo_.update_category_by_name(tx, fio, cat);
        audit_.add(tx, me.id, "record.update_category", "Смена категории для: " + fio + " -> " + cat + "; обновлено=" + std::to_string(upd));
        tx.commit();
        return upd;
    }

    
    int update_full(const UserCtx& me, Record rec) {
        if (!me.is_admin()) throw ServiceError(403, "Только администратор может редактировать данные клиентов");
        if (rec.account_no.empty()) throw ServiceError(400, "account_no required");
        if (rec.full_name.empty()) throw ServiceError(400, "ФИО не должно быть пустым");
        if (rec.category.empty()) throw ServiceError(400, "Категория не должна быть пустой");
        if (rec.year <= 0) throw ServiceError(400, "Неверный год");

        auto conn = db_.open();
        pqxx::work tx(conn);
        int upd = repo_.update_by_account(tx, rec);
        audit_.add(tx, me.id, "record.update", "Полное редактирование: " + rec.full_name + " (" + rec.account_no + "); обновлено=" + std::to_string(upd));
        tx.commit();
        return upd;
    }

auto report_month(const UserCtx& me, int year, int month) {
        (void)me;
        auto conn = db_.open();
        pqxx::work tx(conn);
        auto res = repo_.report_month(tx, year, month);
        tx.commit();
        return res;
    }

    auto report_totals(const UserCtx& me, int year) {
        (void)me;
        auto conn = db_.open();
        pqxx::work tx(conn);
        auto res = repo_.report_totals(tx, year);
        tx.commit();
        return res;
    }

boost::property_tree::ptree import_text(const UserCtx& me, int default_year, const std::string& text) {
    if (!me.is_admin()) throw ServiceError(403, "Только администратор");
    if (default_year <= 0) default_year = 2026;

    auto trim = [](std::string s) {
        auto issp = [](unsigned char c){ return std::isspace(c); };
        while (!s.empty() && issp((unsigned char)s.front())) s.erase(s.begin());
        while (!s.empty() && issp((unsigned char)s.back())) s.pop_back();
        return s;
    };
    auto split = [&](const std::string& line) {
        char delim = (line.find(';') != std::string::npos) ? ';' : ',';
        std::vector<std::string> parts;
        std::string cur;
        std::stringstream ss(line);
        while (std::getline(ss, cur, delim)) parts.push_back(trim(cur));
        return parts;
    };
boost::property_tree::ptree out;
boost::property_tree::ptree errors;
    int inserted = 0;

    auto conn = db_.open();
    pqxx::work tx(conn);

    std::stringstream ss(text);
    std::string line;
    int line_no = 0;
    while (std::getline(ss, line)) {
        line_no++;
        std::string raw = trim(line);
        if (raw.empty()) continue;
        if (!raw.empty() && raw[0] == '#') continue;

        try {
            auto p = split(raw);

            Record rec;
            int idx = 0;

            if (p.size() < 3) throw ServiceError(400, "Слишком мало полей");

            rec.full_name = p[idx++];

            auto looks_like_acc = [](const std::string& s){
                if ((int)s.size() < 6) return false;
                for (char c: s) if (!std::isdigit((unsigned char)c)) return false;
                return true;
            };
            bool has_account = (p.size() >= 4) && looks_like_acc(p[1]);

            if (has_account) rec.account_no = p[idx++];

            rec.category = p[idx++];

            std::string type_s = p[idx++];
            rec.account_type = account_type_from_string(type_s);

            if (rec.account_type == AccountType::Deposit) {
                if ((int)p.size() < idx + 2) throw ServiceError(400, "Для deposit нужны start_month и term_months");
                rec.start_month = std::stoi(p[idx++]);
                rec.term_months = std::stoi(p[idx++]);
                if (rec.start_month < 1 || rec.start_month > 12) throw ServiceError(400, "start_month должен быть 1..12");
                if (rec.term_months <= 0 || rec.term_months > 60) throw ServiceError(400, "term_months должен быть 1..60");
            }

            if (idx >= (int)p.size()) throw ServiceError(400, "Нет поля год");
            rec.year = std::stoi(p[idx++]);
            if (rec.year <= 0) rec.year = default_year;

            if ((int)p.size() < idx + 12) throw ServiceError(400, "Нужно 12 чисел по месяцам");
            for (int m=0; m<12; m++) {
                rec.months[m] = std::stod(p[idx++]);
                if (rec.months[m] < 0) rec.months[m] = 0;
            }

            if (rec.account_no.empty()) rec.account_no = repo_.next_account_no(tx);

            repo_.insert(tx, rec);
            audit_.add(tx, me.id, "record.import", "Импортирован клиент: " + rec.full_name + " (" + rec.account_no + ")");
            inserted++;
        } catch (const std::exception& e) {
boost::property_tree::ptree er;
            er.put("line", line_no);
            er.put("text", raw);
            er.put("error", e.what());
            errors.push_back(std::make_pair("", er));
        }
    }

    tx.commit();

    out.put("inserted", inserted);
    out.add_child("errors", errors);
    return out;
}
private:
    Db db_;
    RecordRepo repo_;
    AuditRepo audit_;
};
