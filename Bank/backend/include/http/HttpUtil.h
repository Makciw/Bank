#pragma once
#include <boost/beast/http.hpp>
#include <boost/property_tree/ptree.hpp>
#include <boost/property_tree/json_parser.hpp>
#include <sstream>
#include <string>

namespace http = boost::beast::http;
using ptree = boost::property_tree::ptree;

inline std::string ptree_to_json(const ptree& pt) {
    std::ostringstream oss;
    boost::property_tree::write_json(oss, pt, false);
    return oss.str();
}

inline ptree json_to_ptree(const std::string& body) {
    std::stringstream ss(body);
    ptree pt;
    boost::property_tree::read_json(ss, pt);
    return pt;
}

inline http::response<http::string_body> json_response(int status, const ptree& pt) {
    http::response<http::string_body> res{http::status(status), 11};
    res.set(http::field::content_type, "application/json; charset=utf-8");
    res.body() = ptree_to_json(pt);
    res.prepare_payload();
    return res;
}

inline http::response<http::string_body> error_response(int status, const std::string& msg) {
    ptree pt;
    pt.put("error", msg);
    return json_response(status, pt);
}
