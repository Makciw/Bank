#pragma once
#include <boost/beast/http.hpp>
#include <string>
#include <vector>
#include <map>
#include "http/HttpUtil.h"
#include "services/AuthService.h"
#include "services/RecordService.h"
#include "services/AuditService.h"

namespace http = boost::beast::http;

inline std::map<std::string, std::string> parse_query(boost::beast::string_view target) {
    std::map<std::string, std::string> out;
    auto pos = target.find('?');
    if (pos == boost::beast::string_view::npos) return out;
    boost::beast::string_view q = target.substr(pos + 1);
    while (!q.empty()) {
        auto amp = q.find('&');
        auto part = (amp == boost::beast::string_view::npos) ? q : q.substr(0, amp);
        auto eq = part.find('=');
        std::string k, v;
        if (eq == boost::beast::string_view::npos) {
            k = std::string(part);
            v = "";
        } else {
            k = std::string(part.substr(0, eq));
            v = std::string(part.substr(eq + 1));
        }
        if (!k.empty()) out[k] = v;
        if (amp == boost::beast::string_view::npos) break;
        q = q.substr(amp + 1);
    }
    return out;
}


inline void add_cors(http::response<http::string_body>& res, const std::string& origin) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
}

inline std::string bearer_token(const http::request<http::string_body>& req) {
    auto it = req.find(http::field::authorization);
    if (it == req.end()) return "";
    std::string v = it->value().to_string();
    const std::string pref = "Bearer ";
    if (v.rfind(pref, 0) != 0) return "";
    return v.substr(pref.size());
}

struct AppContext {
    std::string cors_origin;
    AuthService auth;
    RecordService records;
    AuditService audit;
};


inline http::response<http::string_body> unauthorized_response(AppContext& ctx) {
    auto res = error_response(401, "Unauthorized");
    add_cors(res, ctx.cors_origin);
    return res;
}
inline http::response<http::string_body> handle_options(AppContext& ctx) {
    http::response<http::string_body> res{http::status::no_content, 11};
    add_cors(res, ctx.cors_origin);
    return res;
}

inline std::optional<UserCtx> require_auth(AppContext& ctx, const http::request<http::string_body>& req) {
    auto token = bearer_token(req);
    return ctx.auth.auth_by_token(token);
}

inline http::response<http::string_body> handle_login(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto in = json_to_ptree(req.body());
        std::string u = in.get<std::string>("username", "");
        std::string p = in.get<std::string>("password", "");

        std::string role;
        std::string token = ctx.auth.login(u, p, role);

        ptree out;
        out.put("token", token);
        out.put("role", role);

        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_logout(AppContext& ctx, const http::request<http::string_body>& req) {
    auto token = bearer_token(req);
    if (token.empty()) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }
    ctx.auth.logout(token);
    ptree out; out.put("status","ok");
    auto res = json_response(200, out);
    add_cors(res, ctx.cors_origin);
    return res;
}

inline http::response<http::string_body> handle_register(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto in = json_to_ptree(req.body());
        std::string u = in.get<std::string>("username", "");
        std::string p = in.get<std::string>("password", "");
        ctx.auth.register_user(u, p);
        ptree out; out.put("status","ok");
        auto res = json_response(201, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_me(AppContext& ctx, const http::request<http::string_body>& req) {
    auto me = require_auth(ctx, req);
    if (!me) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }
    ptree out;
    out.put("id", me->id);
    out.put("username", me->username);
    out.put("role", me->role);
    auto res = json_response(200, out);
    add_cors(res, ctx.cors_origin);
    return res;
}

inline http::response<http::string_body> handle_list_users(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto me = require_auth(ctx, req);
        if (!me) throw ServiceError(401, "Unauthorized");
        auto items = ctx.auth.list_users(*me);
        ptree out;
        ptree arr;
        for (auto& u : items) {
            ptree it;
            it.put("id", u.id);
            it.put("username", u.username);
            it.put("role", u.role);
            it.put("is_active", u.is_active ? "true" : "false");
            arr.push_back(std::make_pair("", it));
        }
        out.add_child("items", arr);
        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_create_user(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto me = require_auth(ctx, req);
        if (!me) throw ServiceError(401, "Unauthorized");

        auto in = json_to_ptree(req.body());
        std::string u = in.get<std::string>("username", "");
        std::string p = in.get<std::string>("password", "");
        std::string role = in.get<std::string>("role", "user");

        ctx.auth.create_user_admin(*me, u, p, role);

        ptree out; out.put("status","ok");
        auto res = json_response(201, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}


inline http::response<http::string_body> handle_delete_user(AppContext& ctx, const http::request<http::string_body>& req, int user_id) {
    auto me = require_auth(ctx, req);
    if (!me) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }
    try {
        ctx.auth.delete_user(*me, user_id);
        ptree out;
        out.put("ok", true);
        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const std::exception& e) {
        auto res = error_response(500, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_get_records(AppContext& ctx, const http::request<http::string_body>& req) {
    auto me = require_auth(ctx, req);
    if (!me) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }

    int year = 2026;
    std::string target = req.target().to_string();
    auto pos = target.find("year=");
    if (pos != std::string::npos) {
        try { year = std::stoi(target.substr(pos+5)); } catch(...) {}
    }

    auto items = ctx.records.list(*me, year);

    ptree out;
    ptree arr;
    for (auto& r : items) {
        ptree it;
        it.put("full_name", r.full_name);
        it.put("account_no", r.account_no);
        it.put("category", r.category);
        it.put("account_type", account_type_to_string(r.account_type));
        it.put("start_month", r.start_month);
        it.put("term_months", r.term_months);
        it.put("year", r.year);
        ptree months;
        for (int i=0;i<12;i++) {
            ptree v; v.put("", r.months[i]);
            months.push_back(std::make_pair("", v));
        }
        it.add_child("months", months);
        arr.push_back(std::make_pair("", it));
    }
    out.add_child("items", arr);

    auto res = json_response(200, out);
    add_cors(res, ctx.cors_origin);
    return res;
}

inline http::response<http::string_body> handle_post_record(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto me = require_auth(ctx, req);
        if (!me) throw ServiceError(401, "Unauthorized");

        auto in = json_to_ptree(req.body());
        Record r;
        r.full_name = in.get<std::string>("full_name", "");
        r.category = in.get<std::string>("category", "");
        r.account_type = account_type_from_string(in.get<std::string>("account_type", "current"));
        r.start_month = in.get<int>("start_month", 1);
        r.term_months = in.get<int>("term_months", 12);
        r.year = in.get<int>("year", 0);

        auto months = in.get_child_optional("months");
        if (months) {
            int i=0;
            for (auto& m : *months) {
                if (i>=12) break;
                r.months[i] = m.second.get_value<double>();
                i++;
            }
        }

        std::string acc = ctx.records.add(*me, r);

        ptree out;
        out.put("status","ok");
        out.put("account_no", acc);

        auto res = json_response(201, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}


inline http::response<http::string_body> handle_import_text(AppContext& ctx, const http::request<http::string_body>& req) {
    auto me = require_auth(ctx, req);
    if (!me) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }
    int year = 2026;
    if (auto q = parse_query(req.target()); q.count("year")) year = std::stoi(q["year"]);
    try {
        ptree rep = ctx.records.import_text(*me, year, req.body());
        auto res = json_response(200, rep);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const std::exception& e) {
        auto res = error_response(500, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    }
}


inline http::response<http::string_body> handle_put_record(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto me = require_auth(ctx, req);
        if (!me) throw ServiceError(401, "Unauthorized");

        auto in = json_to_ptree(req.body());
        Record r;
        r.account_no = in.get<std::string>("account_no", "");
        r.full_name  = in.get<std::string>("full_name", "");
        r.category   = in.get<std::string>("category", "");
        r.account_type = account_type_from_string(in.get<std::string>("account_type", "current"));
        r.start_month = in.get<int>("start_month", 1);
        r.term_months = in.get<int>("term_months", 12);
        r.year       = in.get<int>("year", 0);

        auto months = in.get_child_optional("months");
        if (months) {
            int i=0;
            for (auto& m : *months) {
                if (i>=12) break;
                r.months[i] = m.second.get_value<double>();
                i++;
            }
        } else {
        }

        int updated = ctx.records.update_full(*me, r);

        ptree out;
        out.put("status","ok");
        out.put("updated", updated);

        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_delete_records(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto me = require_auth(ctx, req);
        if (!me) throw ServiceError(401, "Unauthorized");

        auto in = json_to_ptree(req.body());
        auto accs_pt = in.get_child_optional("accounts");
        if (!accs_pt) throw ServiceError(400, "accounts[] required");

        std::vector<std::string> accs;
        for (auto& x : *accs_pt) accs.push_back(x.second.get_value<std::string>());

        int deleted = ctx.records.remove_by_accounts(*me, accs);

        ptree out; out.put("status","ok"); out.put("deleted", deleted);
        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_update_category_by_name(AppContext& ctx, const http::request<http::string_body>& req) {
    try {
        auto me = require_auth(ctx, req);
        if (!me) throw ServiceError(401, "Unauthorized");

        auto in = json_to_ptree(req.body());
        auto fio = in.get<std::string>("full_name", "");
        auto cat = in.get<std::string>("category", "");
        if (fio.empty() || cat.empty()) throw ServiceError(400, "full_name and category required");

        int updated = ctx.records.update_category(*me, fio, cat);

        ptree out; out.put("status","ok"); out.put("updated", updated);
        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const ServiceError& e) {
        auto res = error_response(e.status, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (...) {
        auto res = error_response(400, "Неверный JSON или данные");
        add_cors(res, ctx.cors_origin);
        return res;
    }
}

inline http::response<http::string_body> handle_report_month(AppContext& ctx, const http::request<http::string_body>& req) {
    auto me = require_auth(ctx, req);
    if (!me) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }

    int year = 2026, month = 1;
    std::string target = req.target().to_string();
    auto y = target.find("year=");
    auto m = target.find("month=");
    if (y != std::string::npos) try { year = std::stoi(target.substr(y+5)); } catch(...) {}
    if (m != std::string::npos) try { month = std::stoi(target.substr(m+6)); } catch(...) {}

    auto rep = ctx.records.report_month(*me, year, month);
    auto& items = rep.first;
    double total = rep.second;

    ptree out;
    ptree arr;
    for (auto& t : items) {
        ptree it;
        it.put("full_name", std::get<0>(t));
        it.put("account_no", std::get<1>(t));
        it.put("amount", std::get<2>(t));
        arr.push_back(std::make_pair("", it));
    }
    out.add_child("items", arr);
    out.put("total_amount", total);

    auto res = json_response(200, out);
    add_cors(res, ctx.cors_origin);
    return res;
}

inline http::response<http::string_body> handle_report_totals(AppContext& ctx, const http::request<http::string_body>& req) {
    auto me = require_auth(ctx, req);
    if (!me) {
        auto res = error_response(401, "Unauthorized");
        add_cors(res, ctx.cors_origin);
        return res;
    }
    int year = 2026;
    std::string target = req.target().to_string();
    auto y = target.find("year=");
    if (y != std::string::npos) try { year = std::stoi(target.substr(y+5)); } catch(...) {}

    auto items = ctx.records.report_totals(*me, year);
    ptree out;
    ptree arr;
    for (auto& p : items) {
        ptree it;
        it.put("full_name", p.first);
        it.put("total_amount", p.second);
        arr.push_back(std::make_pair("", it));
    }
    out.add_child("items", arr);

    auto res = json_response(200, out);
    add_cors(res, ctx.cors_origin);
    return res;
}



inline http::response<http::string_body> handle_get_record_one(AppContext& ctx, const http::request<http::string_body>& req, const std::string& account_no) {
    auto me = require_auth(ctx, req);
    if (!me) return unauthorized_response(ctx);

    int year = 2026;
    std::string target = req.target().to_string();
    auto y = target.find("year=");
    if (y != std::string::npos) {
        try { year = std::stoi(target.substr(y + 5)); } catch(...) {}
    }

    try {
        Record r = ctx.records.get_one(*me, account_no, year);

        ptree out;
        out.put("id", r.id);
        out.put("full_name", r.full_name);
        out.put("account_no", r.account_no);
        out.put("category", r.category);
        out.put("account_type", account_type_to_string(r.account_type));
        out.put("start_month", r.start_month);
        out.put("term_months", r.term_months);
        out.put("year", r.year);

        ptree months;
        for (auto v : r.months) { ptree n; n.put("", v); months.push_back(std::make_pair("", n)); }
        out.add_child("months", months);

        auto info = calc_interest(r);
        out.put("annual_rate", info.annual_rate);
        out.put("early_withdrawal", info.early_withdrawal);
        out.put("interest_total", info.total_interest);

        ptree im;
        for (auto v : info.monthly_interest) { ptree n; n.put("", v); im.push_back(std::make_pair("", n)); }
        out.add_child("interest_months", im);

        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const std::exception& e) {
        auto res = error_response(404, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    }
}



inline http::response<http::string_body> handle_list_audit(AppContext& ctx, const http::request<http::string_body>& req) {
    auto me = require_auth(ctx, req);
    if (!me) return unauthorized_response(ctx);

    int limit = 200;
    std::string target = req.target().to_string();
    auto p = target.find("limit=");
    if (p != std::string::npos) {
        try { limit = std::stoi(target.substr(p + 6)); } catch(...) {}
    }

    try {
        auto items = ctx.audit.list_last(*me, limit);

        ptree out;
        ptree arr;
        for (auto& a : items) {
            ptree it;
            it.put("id", a.id);
            it.put("created_at", a.created_at);
            it.put("actor_username", a.actor_username);
            it.put("action", a.action);
            it.put("details", a.details);
            arr.push_back(std::make_pair("", it));
        }
        out.add_child("items", arr);

        auto res = json_response(200, out);
        add_cors(res, ctx.cors_origin);
        return res;
    } catch (const std::exception& e) {
        auto res = error_response(403, e.what());
        add_cors(res, ctx.cors_origin);
        return res;
    }
}
