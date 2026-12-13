#ifndef CAMERA_H
#define CAMERA_H

#include <GL/glew.h>
#include <GLFW/glfw3.h>
#include <glm/glm.hpp>
#include "Math.h"

class Camera {
private:
    float distance = 10.0f;
    float yaw = -90.0f;
    float pitch = -30.0f;
    float sensitivity = 1.0f;
    float lastX = 1000.0f, lastY = 1000.0f;
    bool firstMouse = true;
    glm::vec3 target = glm::vec3(0.0f);

public:
    Camera(float initialDistance = 10.0f);
    
    void mouseCallback(double xpos, double ypos);
    void scrollCallback(double xoffset, double yoffset);
    glm::mat4 getViewMatrix() const;
    glm::vec3 getPosition() const;
    void setTarget(const glm::vec3& newTarget) { target = newTarget; }
    
    // Add getters for yaw and pitch
    float getYaw() const { return yaw; }
    float getPitch() const { return pitch; }
};

#endif // CAMERA_H