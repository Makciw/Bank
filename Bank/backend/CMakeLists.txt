cmake_minimum_required(VERSION 3.14)
project(sberbank_backend CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Boost REQUIRED COMPONENTS system thread)
find_package(OpenSSL REQUIRED)
find_package(PkgConfig REQUIRED)
pkg_check_modules(PQXX REQUIRED libpqxx)

add_executable(sberbank_backend
    src/main.cpp
)

target_include_directories(sberbank_backend PRIVATE include ${PQXX_INCLUDE_DIRS})
target_link_libraries(sberbank_backend PRIVATE Boost::system Boost::thread OpenSSL::SSL OpenSSL::Crypto ${PQXX_LIBRARIES})
