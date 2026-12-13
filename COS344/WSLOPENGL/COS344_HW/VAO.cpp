#include "VAO.h"

VAO::VAO() {
    glGenVertexArrays(1, &ID);
}

VAO::~VAO() {
    glDeleteVertexArrays(1, &ID);
}

void VAO::bind() const {
    glBindVertexArray(ID);
}

void VAO::unbind() const {
    glBindVertexArray(0);
}

void VAO::setAttribute(const VBO& vbo, GLuint layout, GLint size, GLenum type, GLboolean normalized, GLsizei stride, const void* offset) {
    bind();
    vbo.bind();
    glEnableVertexAttribArray(layout);
    glVertexAttribPointer(layout, size, type, normalized, stride, offset);
    vbo.unbind();
}