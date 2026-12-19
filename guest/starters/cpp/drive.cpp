#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>

// Differential drive in SI units. Scale both wheels together to preserve
// curvature when either speed exceeds the motor limit.
struct Wheels { double left, right; };

Wheels targets(double linear, double yaw_rate, double track = 0.268, double limit = 0.9)
{
    if (!std::isfinite(linear) || !std::isfinite(yaw_rate) || !std::isfinite(track) ||
        !std::isfinite(limit) || track <= 0.0 || limit <= 0.0)
        throw std::invalid_argument("Invalid drive geometry or command");
    const double delta = yaw_rate * track / 2.0;
    Wheels v{linear - delta, linear + delta};
    const double peak = std::max(std::abs(v.left), std::abs(v.right));
    if (!std::isfinite(peak))
        throw std::overflow_error("Velocity overflow");
    if (peak > limit) {
        v.left *= limit / peak;
        v.right *= limit / peak;
    }
    return v;
}

double number(const std::string &s)
{
    std::size_t n;
    const double x = std::stod(s, &n);
    if (n != s.size())
        throw std::invalid_argument("Expected a decimal number");
    return x;
}

int main(int argc, char **argv)
{
    try {
        if (argc != 3)
            throw std::invalid_argument("usage: ./drive linear_m_s yaw_rad_s");
        const auto wheels = targets(number(argv[1]), number(argv[2]));
        std::cout << std::fixed << std::setprecision(3)
                  << "left=" << wheels.left << " right=" << wheels.right << " m/s\n";
    } catch (const std::exception &error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
