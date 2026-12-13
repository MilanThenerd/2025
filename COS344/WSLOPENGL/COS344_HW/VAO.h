#ifndef VAO_H
#define VAO_H

#include <GL/glew.h>
#include "VBO.h"

class VAO {
private:
    GLuint ID;

public:
    VAO();
    ~VAO();

    void bind() const;
    void unbind() const;
    void setAttribute(const VBO& vbo, GLuint layout, GLint size, GLenum type, GLboolean normalized, GLsizei stride, const void* offset);
    GLuint getID() const { return ID; }
};

#endif // VAO_H