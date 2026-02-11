#include <boost/asio.hpp>
#include <boost/beast.hpp>
#include <cstdlib>
#include <iostream>
#include <thread>

#include "db/Db.h"
#include "db/UserRepo.h"
#include "db/SessionRepo.h"
#include "db/RecordRepo.h"
#include "db/AuditRepo.h"
#include "services/AuthService.h"
#include "services/RecordService.h"
#include "services/AuditService.h"
#include "http/Router.h"

namespace asio = boost::asio;
namespace beast = boost::beast;
namespace http = beast::http;
using tcp = asio::ip::tcp;

static std::string env_or(const char* key, const std::string& defv) {
    const char* v = std::getenv(key);
    return v ? std::string(v) : defv;
}

static void do_session(tcp::socket sock, AppContext& ctx) {
    beast::flat_buffer buffer;
    beast::error_code ec;

    for (;;) {
        http::request<http::string_body> req;
        http::read(sock, buffer, req, ec);
        if (ec == http::error::end_of_stream) break;
        if (ec) break;

        auto res = route(ctx, req);
        res.keep_alive(false);
        http::write(sock, res, ec);
        if (ec) break;

        if (!res.keep_alive()) break;
    }

    sock.shutdown(tcp::socket::shutdown_send, ec);
}

int main() {
    try {
        const std::string db_url = env_or("DB_URL", "postgresql://sberbank:sberbank@db:5432/sberbank");
        const std::string cors_origin = env_or("CORS_ORIGIN", "http://localhost:5173");
        const int port = std::stoi(env_or("PORT", "8080"));
        const int ttl = std::stoi(env_or("TOKEN_TTL_HOURS", "24"));

        Db db(db_url);
        UserRepo userRepo;
        SessionRepo sessionRepo;
        RecordRepo recordRepo;
        AuditRepo auditRepo;

        AuthService auth(db, userRepo, sessionRepo, ttl);
        RecordService records(db, recordRepo, auditRepo);
        AuditService audit(db, auditRepo);

        AppContext ctx{cors_origin, auth, records, audit};

        asio::io_context ioc{1};
        tcp::acceptor acceptor{ioc, {tcp::v4(), (unsigned short)port}};

        std::cout << "[backend] Beast server on port " << port << "\n";

        for (;;) {
            tcp::socket sock{ioc};
            acceptor.accept(sock);
            std::thread([s = std::move(sock), &ctx]() mutable { do_session(std::move(s), ctx); }).detach();
        }
    } catch (const std::exception& e) {
        std::cerr << "Fatal: " << e.what() << "\n";
        return 1;
    }
}
