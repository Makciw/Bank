#pragma once
#include <boost/beast/http.hpp>
#include <string>
#include "http/Handlers.h"

namespace http = boost::beast::http;

inline http::response<http::string_body> route(AppContext& ctx, const http::request<http::string_body>& req) {
    const std::string target = req.target().to_string();
    const std::string path = target.substr(0, target.find('?'));
    const auto method = req.method();

    if (method == http::verb::options) return handle_options(ctx);

    if (method == http::verb::post && path == "/api/login") return handle_login(ctx, req);
    if (method == http::verb::post && path == "/api/logout") return handle_logout(ctx, req);
    if (method == http::verb::get  && path == "/api/me") return handle_me(ctx, req);
    if (method == http::verb::post && path == "/api/register") return handle_register(ctx, req);

    if (method == http::verb::get  && path == "/api/users") return handle_list_users(ctx, req);
    if (method == http::verb::post && path == "/api/users") return handle_create_user(ctx, req);
    if (method == http::verb::delete_ && path.rfind("/api/users/", 0) == 0) {
        int id = std::stoi(path.substr(std::string("/api/users/").size()));
        return handle_delete_user(ctx, req, id);
    }

    if (method == http::verb::get  && path == "/api/records") return handle_get_records(ctx, req);
    if (method == http::verb::get  && path.rfind("/api/records/", 0) == 0) {
        auto acc = path.substr(std::string("/api/records/").size());
        return handle_get_record_one(ctx, req, acc);
    }
    if (method == http::verb::get  && path.rfind("/api/records/", 0) == 0) {
        std::string acc = path.substr(std::string("/api/records/").size());
        auto pos = acc.find("?"); if (pos != std::string::npos) acc = acc.substr(0,pos);
        return handle_get_record_one(ctx, req, acc);
    }
    if (method == http::verb::post && path == "/api/records/import") return handle_import_text(ctx, req);
    if (method == http::verb::post && path == "/api/records") return handle_post_record(ctx, req);
    if (method == http::verb::put  && path == "/api/records") return handle_put_record(ctx, req);
    if (method == http::verb::delete_ && path == "/api/records") return handle_delete_records(ctx, req);
    if (method == http::verb::put && path == "/api/records/category") return handle_update_category_by_name(ctx, req);

    if (method == http::verb::get && path.rfind("/api/reports/month", 0) == 0) return handle_report_month(ctx, req);
    if (method == http::verb::get && path.rfind("/api/reports/totals", 0) == 0) return handle_report_totals(ctx, req);

    if (method == http::verb::get && path.rfind("/api/audit", 0) == 0) return handle_list_audit(ctx, req);

    auto res = error_response(404, "Not found");
    add_cors(res, ctx.cors_origin);
    return res;
}
