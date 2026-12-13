#ifndef VBO_H
#define VBO_H

#include <GL/glew.h>
#include <vector>

class VBO {
private:
    GLuint ID;
    GLenum type;
    GLenum usage;

public:
    VBO(GLenum bufferType = GL_ARRAY_BUFFER, GLenum usageHint = GL_STATIC_DRAW);
    ~VBO();

    void bind() const;
    void unbind() const;
    void bufferData(const std::vector<GLfloat>& data);
    void bufferSubData(const std::vector<GLfloat>& data, GLintptr offset = 0);
    GLuint getID() const { return ID; }
};

#endif // VBO_H