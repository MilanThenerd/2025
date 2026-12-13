#ifndef POLYHEDRONS_H
#define POLYHEDRONS_H

#include <GL/glew.h>
#include <vector>
#include <memory>
#include <glm/glm.hpp>
#include "Math.h"
#include "Texture.h"
#include "TextureManager.h"

class Polyhedrons {
private:
    std::vector<GLfloat> vertices;
    std::vector<GLfloat> colors;
    std::vector<GLfloat> transformedVertices;
    std::vector<GLfloat> normals;
    std::vector<GLfloat> texCoords;
    GLuint VAO = 0, VBO = 0, CBO = 0, NBO = 0, TBO = 0;
    glm::vec3 position = {0.0f, 0.0f, 0.0f};
    float scale[3] = {1.0f, 1.0f, 1.0f};
    glm::vec3 rotation = {0.0f, 0.0f, 0.0f};
    int vertexCount = 0;
    bool alpha = false;
    
    // Texture support
    std::shared_ptr<Texture> texture;

    void calculateCenter(float &centerX, float &centerY, float &centerZ);
    void applyTransform();

public:
    Polyhedrons(std::vector<GLfloat> v, std::vector<GLfloat> c, std::vector<GLfloat> n, bool a = false);
    Polyhedrons(std::vector<GLfloat> v, std::vector<GLfloat> c, std::vector<GLfloat> n, std::vector<GLfloat> t, bool a = false);
    ~Polyhedrons();
    
    // Delete copy constructor and assignment
    Polyhedrons(const Polyhedrons &) = delete;
    Polyhedrons &operator=(const Polyhedrons &) = delete;

    void draw();
    void draw(GLuint useTextureUniform, GLuint diffuseTextureUniform);
    void upload();
    glm::mat4 getTransformationMatrix() const;
    void applyLocalRotation(float angleDegrees, const glm::vec3 &axis);
    void setPosition(float x, float y, float z);
    void setScale(float x, float y, float z);
    void setRotation(float x, float y, float z);
    void move(float x, float y, float z);
    void rotate(float x, float y, float z);
    void changeScale(float x, float y, float z);
    glm::vec3 getPosition() const;
    void getScale(float &x, float &y, float &z) const;
    glm::vec3 getRotation() const;
    void setTransformation(const glm::mat4 &transform);
    void printVertices();
    
    // Texture support
    void setTexCoords(const std::vector<GLfloat>& texCoords);
    bool hasTexCoords() const { return !texCoords.empty(); }
    void setTexture(const std::string& texturePath);
    bool hasTexture() const { return texture != nullptr; }
    void bindTexture(GLenum textureUnit = GL_TEXTURE1) const;
    void unbindTexture() const;
};

#endif // POLYHEDRONS_H