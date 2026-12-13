#ifndef UTILS_H
#define UTILS_H

#include <GL/glew.h>
#include <vector>
#include <string>
#include <fstream>
#include <sstream>

// Load vertices from a file
inline std::vector<GLfloat> vertices(const std::string& filename) {
    std::vector<GLfloat> verts;
    std::ifstream file(filename);
    if (file.is_open()) {
        std::string line;
        while (std::getline(file, line)) {
            std::istringstream iss(line);
            GLfloat value;
            while (iss >> value) {
                verts.push_back(value);
            }
        }
    }
    return verts;
}

// Create color data with uniform values
inline std::vector<GLfloat> getColor(float r, float g, float b, size_t count, float alpha = 1.0f) {
    std::vector<GLfloat> colors;
    colors.reserve(count * 4);
    for (size_t i = 0; i < count; ++i) {
        colors.push_back(r);
        colors.push_back(g);
        colors.push_back(b);
        colors.push_back(alpha);
    }
    return colors;
}

// Load colors from a file
inline std::vector<GLfloat> getColor(const std::string& filename, bool normalize = true) {
    std::vector<GLfloat> colors;
    std::ifstream file(filename);
    if (file.is_open()) {
        std::string line;
        while (std::getline(file, line)) {
            std::istringstream iss(line);
            GLfloat value;
            while (iss >> value) {
                colors.push_back(normalize ? value / 255.0f : value);
            }
        }
    }
    return colors;
}

#endif // UTILS_H