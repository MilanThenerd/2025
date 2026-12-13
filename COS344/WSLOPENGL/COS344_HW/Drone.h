#ifndef DRONE_H
#define DRONE_H

#include <GL/glew.h>
#include <glm/glm.hpp>
#include <memory>
#include "Polyhedrons.h"

class Drone {
private:
    std::unique_ptr<Polyhedrons> body;
    glm::vec3 position = glm::vec3(0.0f);
    glm::vec3 rotation = glm::vec3(0.0f);
    glm::vec3 forward = glm::vec3(0.0f, 0.0f, -1.0f);
    glm::vec3 up = glm::vec3(0.0f, 1.0f, 0.0f);
    glm::vec3 right = glm::vec3(1.0f, 0.0f, 0.0f);
    glm::vec3 bodyOffset = glm::vec3(0.0f);
    
    // Lighting properties
    glm::vec3 lightColor = glm::vec3(1.0f);
    float lightIntensity = 1.0f;
    bool lightsOn = false;
    float lightRange = 50.0f;
    float lightCutoffAngle = 30.0f;
    glm::vec3 lightOffset = glm::vec3(0.0f, -0.2f, 0.5f);
    
    // Movement tilt properties
    float maxTiltAngle = -15.0f; // Maximum tilt angle in degrees
    glm::vec3 lastMoveDirection = glm::vec3(0.0f);

    void rebuildOrientation();
    void rotateLocal(const glm::vec3& axis, float degrees);
    void updateTransforms();
    void applyTiltBasedOnMovement(const glm::vec3& moveDirection);

public:
    Drone(std::vector<GLfloat> bodyVertices, std::vector<GLfloat> bodyColor);
    Drone(std::unique_ptr<Polyhedrons> bodyMesh); // New constructor
    ~Drone();

    void upload();
    void draw();
    void draw(GLuint useTextureUniform, GLuint diffuseTextureUniform);
    glm::mat4 buildTransformMatrix();
    void faceMovementDirection(const glm::vec3& moveDirection, float deltaTime, float rotationSpeed = 5.0f);
    void setForwardDirection(const glm::vec3& newForward); // New method to set forward direction
    void pitch(float degrees, bool updateTransform = true);
    void yaw(float degrees, bool updateTransform = true);
    void roll(float degrees, bool updateTransform = true);
    void resetOrientation();
    void move(glm::vec3 movement);
    
    // Getters
    glm::vec3 getPosition() const;
    glm::vec3 getForward() const;
    glm::vec3 getUp() const;
    glm::vec3 getRight() const;
    
    // Lighting functions
    void toggleLights();
    void setLightColor(float r, float g, float b);
    void setLightIntensity(float intensity);
    void setLightPosition(glm::vec3 pos);
    glm::vec3 getLightPosition() const;
    glm::vec3 getLightDirection() const;
    bool areLightsOn() const;
    glm::vec3 getLightColor() const;
    void setLightRange(float range);
    float getLightRange() const;
    void setLightCutoff(float degrees);
    float getLightCutoff() const;
};

#endif // DRONE_H