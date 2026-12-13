#ifndef TEXTURE_H
#define TEXTURE_H

#include <GL/glew.h>
#include <string>

class Texture {
private:
    GLuint textureID;
    int width, height, channels;
    
public:
    Texture();
    ~Texture();
    
    // Delete copy constructor and assignment
    Texture(const Texture&) = delete;
    Texture& operator=(const Texture&) = delete;
    
    bool loadFromFile(const std::string& path);
    void bind(GLenum textureUnit = GL_TEXTURE0) const;
    void unbind() const;
    
    GLuint getID() const { return textureID; }
    int getWidth() const { return width; }
    int getHeight() const { return height; }
    int getChannels() const { return channels; }
};

#endif // TEXTURE_H 