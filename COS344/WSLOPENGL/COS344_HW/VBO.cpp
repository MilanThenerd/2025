#include "VBO.h"

VBO::VBO(GLenum bufferType, GLenum usageHint) : type(bufferType), usage(usageHint) {
    glGenBuffers(1, &ID);
}

VBO::~VBO() {
    glDeleteBuffers(1, &ID);
}

void VBO::bind() const {
    glBindBuffer(type, ID);
}

void VBO::unbind() const {
    glBindBuffer(type, 0);
}

void VBO::bufferData(const std::vector<GLfloat>& data) {
    bind();
    glBufferData(type, data.size() * sizeof(GLfloat), data.data(), usage);
}

void VBO::bufferSubData(const std::vector<GLfloat>& data, GLintptr offset) {
    bind();
    glBufferSubData(type, offset, data.size() * sizeof(GLfloat), data.data());
}