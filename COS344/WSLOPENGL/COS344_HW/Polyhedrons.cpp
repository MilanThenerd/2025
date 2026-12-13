#include "Polyhedrons.h"
#include <stdexcept>
#include <iostream>
#include <memory>

Polyhedrons::Polyhedrons(std::vector<GLfloat> v, std::vector<GLfloat> c, std::vector<GLfloat> n, bool a)
    : vertices(v), colors(c), normals(n), alpha(a) {
    vertexCount = v.size() / 3;
    if (vertexCount <= 0) {
        throw std::runtime_error("Vertex count must be positive");
    }
    transformedVertices = vertices;
}

Polyhedrons::Polyhedrons(std::vector<GLfloat> v, std::vector<GLfloat> c, std::vector<GLfloat> n, std::vector<GLfloat> t, bool a)
    : vertices(v), colors(c), normals(n), texCoords(t), alpha(a) {
    vertexCount = v.size() / 3;
    if (vertexCount <= 0) {
        throw std::runtime_error("Vertex count must be positive");
    }
    transformedVertices = vertices;
}

Polyhedrons::~Polyhedrons() {
    glDeleteVertexArrays(1, &VAO);
    glDeleteBuffers(1, &VBO);
    glDeleteBuffers(1, &CBO);
    glDeleteBuffers(1, &NBO);
    glDeleteBuffers(1, &TBO);
    transformedVertices.clear();
}

void Polyhedrons::calculateCenter(float &centerX, float &centerY, float &centerZ) {
    centerX = centerY = centerZ = 0.0f;
    for (int i = 0; i < vertexCount * 3; i += 3) {
        centerX += vertices[i];
        centerY += vertices[i + 1];
        centerZ += vertices[i + 2];
    }
    centerX /= vertexCount;
    centerY /= vertexCount;
    centerZ /= vertexCount;
}

void Polyhedrons::draw() {
    if (VAO == 0) {
        throw std::runtime_error("Polyhedron not uploaded to GPU. Call upload() first.");
    }
    glBindVertexArray(VAO);
    glDrawArrays(GL_TRIANGLES, 0, vertexCount);
    glBindVertexArray(0);
}

void Polyhedrons::draw(GLuint useTextureUniform, GLuint diffuseTextureUniform) {
    if (VAO == 0) {
        throw std::runtime_error("Polyhedron not uploaded to GPU. Call upload() first.");
    }
    
    // Set texture uniforms
    bool useTexture = hasTexCoords() && hasTexture();
    glUniform1i(useTextureUniform, useTexture ? 1 : 0);
    
    if (useTexture) {
        bindTexture(GL_TEXTURE1); // Use texture unit 1 (0 is for shadow map)
        glUniform1i(diffuseTextureUniform, 1);
    }
    
    glBindVertexArray(VAO);
    glDrawArrays(GL_TRIANGLES, 0, vertexCount);
    glBindVertexArray(0);
    
    if (useTexture) {
        unbindTexture();
    }
}

void Polyhedrons::upload() {
    glGenVertexArrays(1, &VAO);
    glGenBuffers(1, &VBO);
    glGenBuffers(1, &CBO);
    glGenBuffers(1, &NBO);
    if (!texCoords.empty()) {
        glGenBuffers(1, &TBO);
    }

    glBindVertexArray(VAO);

    // Upload vertices
    glBindBuffer(GL_ARRAY_BUFFER, VBO);
    glBufferData(GL_ARRAY_BUFFER, vertexCount * 3 * sizeof(GLfloat), transformedVertices.data(), GL_DYNAMIC_DRAW);
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, 0, nullptr);

    // Upload colors
    glBindBuffer(GL_ARRAY_BUFFER, CBO);
    if (alpha) {
        glBufferData(GL_ARRAY_BUFFER, vertexCount * 4 * sizeof(GLfloat), colors.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1, 4, GL_FLOAT, GL_FALSE, 0, nullptr);
    } else {
        glBufferData(GL_ARRAY_BUFFER, vertexCount * 3 * sizeof(GLfloat), colors.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, 0, nullptr);
    }

    // Upload normals if they exist
    if (!normals.empty()) {
        glBindBuffer(GL_ARRAY_BUFFER, NBO);
        glBufferData(GL_ARRAY_BUFFER, normals.size() * sizeof(GLfloat), normals.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(2);
        glVertexAttribPointer(2, 3, GL_FLOAT, GL_FALSE, 0, nullptr);
    }

    // Upload texture coordinates if they exist
    if (!texCoords.empty()) {
        glBindBuffer(GL_ARRAY_BUFFER, TBO);
        glBufferData(GL_ARRAY_BUFFER, texCoords.size() * sizeof(GLfloat), texCoords.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(3);
        glVertexAttribPointer(3, 2, GL_FLOAT, GL_FALSE, 0, nullptr);
    }
    
    glBindVertexArray(0);
}

void Polyhedrons::applyTransform() {
    glm::mat4 transform = getTransformationMatrix();
    glm::mat3 normalMatrix = glm::transpose(glm::inverse(glm::mat3(transform)));

    for (int i = 0; i < vertexCount * 3; i += 3) {
        glm::vec4 vertex(vertices[i], vertices[i + 1], vertices[i + 2], 1.0f);
        glm::vec4 transformed = transform * vertex;
        transformedVertices[i] = transformed.x;
        transformedVertices[i + 1] = transformed.y;
        transformedVertices[i + 2] = transformed.z;
    }

    for (size_t i = 0; i < normals.size(); i += 3) {
        glm::vec3 normal(normals[i], normals[i + 1], normals[i + 2]);
        glm::vec3 transformedNormal = normalMatrix * normal;
        transformedNormal = glm::normalize(transformedNormal);
        normals[i] = transformedNormal.x;
        normals[i + 1] = transformedNormal.y;
        normals[i + 2] = transformedNormal.z;
    }

    if (VBO != 0) {
        glBindBuffer(GL_ARRAY_BUFFER, VBO);
        glBufferSubData(GL_ARRAY_BUFFER, 0, vertexCount * 3 * sizeof(GLfloat), transformedVertices.data());
    }
    if (!normals.empty() && NBO != 0) {
        glBindBuffer(GL_ARRAY_BUFFER, NBO);
        glBufferSubData(GL_ARRAY_BUFFER, 0, normals.size() * sizeof(GLfloat), normals.data());
    }
}

glm::mat4 Polyhedrons::getTransformationMatrix() const {
    glm::mat4 model = glm::mat4(1.0f);
    model = Math::translate(model, position);
    model = Math::rotate(model, glm::radians(rotation.x), glm::vec3(1.0f, 0.0f, 0.0f));
    model = Math::rotate(model, glm::radians(rotation.y), glm::vec3(0.0f, 1.0f, 0.0f));
    model = Math::rotate(model, glm::radians(rotation.z), glm::vec3(0.0f, 0.0f, 1.0f));
    model = Math::scale(model, glm::vec3(scale[0], scale[1], scale[2]));
    return model;
}

void Polyhedrons::applyLocalRotation(float angleDegrees, const glm::vec3 &axis) {
    glm::mat4 rotation = Math::rotate(glm::mat4(1.0f), glm::radians(angleDegrees), axis);
    for (int i = 0; i < vertexCount * 3; i += 3) {
        glm::vec4 vertex(vertices[i], vertices[i + 1], vertices[i + 2], 1.0f);
        glm::vec4 transformed = rotation * vertex;
        transformedVertices[i] = transformed.x;
        transformedVertices[i + 1] = transformed.y;
        transformedVertices[i + 2] = transformed.z;
    }
    if (VBO != 0) {
        glBindBuffer(GL_ARRAY_BUFFER, VBO);
        glBufferSubData(GL_ARRAY_BUFFER, 0, vertexCount * 3 * sizeof(GLfloat), transformedVertices.data());
    }
}

void Polyhedrons::setPosition(float x, float y, float z) {
    position.x = x;
    position.y = y;
    position.z = z;
    applyTransform();
}

void Polyhedrons::setScale(float x, float y, float z) {
    scale[0] = x;
    scale[1] = y;
    scale[2] = z;
    applyTransform();
}

void Polyhedrons::setRotation(float x, float y, float z) {
    rotation.x = x;
    rotation.y = y;
    rotation.z = z;
    applyTransform();
}

void Polyhedrons::move(float x, float y, float z) {
    position.x += x;
    position.y += y;
    position.z += z;
    applyTransform();
}

void Polyhedrons::rotate(float x, float y, float z) {
    rotation.x += x;
    rotation.y += y;
    rotation.z += z;
    applyTransform();
}

void Polyhedrons::changeScale(float x, float y, float z) {
    scale[0] *= x;
    scale[1] *= y;
    scale[2] *= z;
    applyTransform();
}

glm::vec3 Polyhedrons::getPosition() const {
    return position;
}

void Polyhedrons::getScale(float &x, float &y, float &z) const {
    x = scale[0];
    y = scale[1];
    z = scale[2];
}

glm::vec3 Polyhedrons::getRotation() const {
    return rotation;
}

void Polyhedrons::setTransformation(const glm::mat4 &transform) {
    for (int i = 0; i < vertexCount * 3; i += 3) {
        glm::vec4 vertex(vertices[i], vertices[i + 1], vertices[i + 2], 1.0f);
        glm::vec4 transformed = transform * vertex;
        transformedVertices[i] = transformed.x;
        transformedVertices[i + 1] = transformed.y;
        transformedVertices[i + 2] = transformed.z;
    }

    if (VBO != 0) {
        glBindBuffer(GL_ARRAY_BUFFER, VBO);
        glBufferSubData(GL_ARRAY_BUFFER, 0, vertexCount * 3 * sizeof(GLfloat), transformedVertices.data());
    }
}

void Polyhedrons::printVertices() {
    for (int i = 0; i < vertexCount * 3; i += 3) {
        std::cout << vertices[i] << " " << vertices[i + 1] << " " << vertices[i + 2] << "\n";
    }
}

void Polyhedrons::setTexCoords(const std::vector<GLfloat>& newTexCoords) {
    texCoords = newTexCoords;
    
    // If already uploaded, update the texture buffer
    if (TBO != 0 && !texCoords.empty()) {
        glBindBuffer(GL_ARRAY_BUFFER, TBO);
        glBufferData(GL_ARRAY_BUFFER, texCoords.size() * sizeof(GLfloat), texCoords.data(), GL_STATIC_DRAW);
    }
}

void Polyhedrons::setTexture(const std::string& texturePath) {
    texture = TextureManager::getInstance().getTexture(texturePath);
    if (!texture) {
        std::cout << "Warning: Failed to load texture: " << texturePath << std::endl;
    }
}

void Polyhedrons::bindTexture(GLenum textureUnit) const {
    if (texture) {
        texture->bind(textureUnit);
    }
}

void Polyhedrons::unbindTexture() const {
    if (texture) {
        texture->unbind();
    }
}