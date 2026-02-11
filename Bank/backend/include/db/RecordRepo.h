#pragma once
#include <pqxx/pqxx>
#include <string>
#include <vector>
#include <tuple>
#include <stdexcept>
#include "domain/Record.h"

class RecordRepo {
public:
    std::string next_account_no(pqxx::work& tx) const {
        auto r = tx.exec(
            "SELECT COALESCE(MAX(account_no::bigint), 1000000) + 1 AS next_no "
            "FROM records WHERE account_no ~ '^[0-9]+$'"
        );
        return r[0]["next_no"].as<std::string>();
    }

    void insert(pqxx::work& tx, Record& rec) const {
        if (rec.account_no.empty())
            rec.account_no = next_account_no(tx);

        tx.exec_params(
            "INSERT INTO records(full_name, account_no, category, account_type, start_month, term_months, year,"
            " m1,m2,m3,m4,m5,m6,m7,m8,m9,m10,m11,m12)"
            " VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)",
            rec.full_name,
            rec.account_no,
            rec.category,
            account_type_to_string(rec.account_type),
            rec.start_month,
            rec.term_months,
            rec.year,
            rec.months[0], rec.months[1], rec.months[2], rec.months[3],
            rec.months[4], rec.months[5], rec.months[6], rec.months[7],
            rec.months[8], rec.months[9], rec.months[10], rec.months[11]
        );
    }

    std::vector<Record> list_by_year(pqxx::work& tx, int year) const {
        auto r = tx.exec_params(
            "SELECT id, full_name, account_no, category, account_type, start_month, term_months, year,"
            " m1,m2,m3,m4,m5,m6,m7,m8,m9,m10,m11,m12 "
            "FROM records WHERE year=$1 ORDER BY id",
            year
        );
        std::vector<Record> out;
        out.reserve(r.size());
        for (auto row : r) {
            Record rec;
            rec.id = row["id"].as<int>();
            rec.full_name = row["full_name"].as<std::string>();
            rec.account_no = row["account_no"].as<std::string>();
            rec.category = row["category"].as<std::string>();
            rec.account_type = account_type_from_string(row["account_type"].as<std::string>());
            rec.start_month = row["start_month"].as<int>();
            rec.term_months = row["term_months"].as<int>();
            rec.year = row["year"].as<int>();
            for (int i = 0; i < 12; i++)
                rec.months[i] = row["m" + std::to_string(i + 1)].as<double>();
            out.push_back(std::move(rec));
        }
        return out;
    }

    Record get_by_account(pqxx::work& tx, const std::string& account_no, int year) const {
        auto r = tx.exec_params(
            "SELECT id, full_name, account_no, category, account_type, start_month, term_months, year,"
            " m1,m2,m3,m4,m5,m6,m7,m8,m9,m10,m11,m12 "
            "FROM records WHERE account_no=$1 AND year=$2 LIMIT 1",
            account_no, year
        );
        if (r.empty()) throw std::runtime_error("Not found");

        auto row = r[0];
        Record rec;
        rec.id = row["id"].as<int>();
        rec.full_name = row["full_name"].as<std::string>();
        rec.account_no = row["account_no"].as<std::string>();
        rec.category = row["category"].as<std::string>();
        rec.account_type = account_type_from_string(row["account_type"].as<std::string>());
        rec.start_month = row["start_month"].as<int>();
        rec.term_months = row["term_months"].as<int>();
        rec.year = row["year"].as<int>();
        for (int i = 0; i < 12; i++)
            rec.months[i] = row["m" + std::to_string(i + 1)].as<double>();
        return rec;
    }

    int delete_by_accounts(pqxx::work& tx, const std::vector<std::string>& accs) const {
        int deleted = 0;
        for (const auto& a : accs) {
            auto r = tx.exec_params("DELETE FROM records WHERE account_no=$1", a);
            deleted += (int)r.affected_rows();
        }
        return deleted;
    }

    int update_category_by_name(pqxx::work& tx, const std::string& fio, const std::string& cat) const {
        auto r = tx.exec_params("UPDATE records SET category=$1 WHERE full_name=$2", cat, fio);
        return (int)r.affected_rows();
    }

    int update_by_account(pqxx::work& tx, const Record& rec) const {
        auto r = tx.exec_params(
            "UPDATE records SET full_name=$1, category=$2, account_type=$3, start_month=$4, term_months=$5, year=$6,"
            " m1=$7,m2=$8,m3=$9,m4=$10,m5=$11,m6=$12,m7=$13,m8=$14,m9=$15,m10=$16,m11=$17,m12=$18"
            " WHERE account_no=$19",
            rec.full_name,
            rec.category,
            account_type_to_string(rec.account_type),
            rec.start_month,
            rec.term_months,
            rec.year,
            rec.months[0], rec.months[1], rec.months[2], rec.months[3],
            rec.months[4], rec.months[5], rec.months[6], rec.months[7],
            rec.months[8], rec.months[9], rec.months[10], rec.months[11],
            rec.account_no
        );
        return (int)r.affected_rows();
    }

    std::pair<std::vector<std::tuple<std::string,std::string,double>>, double>
    report_month(pqxx::work& tx, int year, int month) const {
        if (month < 1 || month > 12) return {{}, 0.0};
        std::string col = "m" + std::to_string(month);
        auto r = tx.exec(
            "SELECT full_name, account_no, " + col + " AS amount "
            "FROM records WHERE year=" + tx.quote(year) + " AND " + col + " > 0 "
            "ORDER BY full_name"
        );
        std::vector<std::tuple<std::string,std::string,double>> items;
        items.reserve(r.size());
        double total = 0.0;
        for (auto row : r) {
            double amt = row["amount"].as<double>();
            total += amt;
            items.emplace_back(row["full_name"].as<std::string>(),
                               row["account_no"].as<std::string>(),
                               amt);
        }
        return {items, total};
    }

    std::vector<std::pair<std::string,double>> report_totals(pqxx::work& tx, int year) const {
        auto r = tx.exec_params(
            "SELECT full_name, (m1+m2+m3+m4+m5+m6+m7+m8+m9+m10+m11+m12) AS total_amount "
            "FROM records WHERE year=$1 ORDER BY full_name",
            year
        );
        std::vector<std::pair<std::string,double>> out;
        out.reserve(r.size());
        for (auto row : r) {
            out.emplace_back(row["full_name"].as<std::string>(),
                             row["total_amount"].as<double>());
        }
        return out;
    }
};
