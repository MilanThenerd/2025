#include "Camera.h"

Camera::Camera(float initialDistance) : distance(initialDistance) {}

void Camera::mouseCallback(double xpos, double ypos) {
    if (firstMouse) {
        lastX = xpos;
        lastY = ypos;
        firstMouse = false;
        return;
    }

    float xoffset = xpos - lastX;
    float yoffset = lastY - ypos;
    lastX = xpos;
    lastY = ypos;

    xoffset *= sensitivity;
    yoffset *= sensitivity;

    yaw += xoffset;
    pitch += yoffset;

    pitch = glm::clamp(pitch, -89.0f, 89.0f);
}

void Camera::scrollCallback(double xoffset, double yoffset) {
    distance -= yoffset;
    distance = glm::clamp(distance, 2.0f, 50.0f);
}

glm::vec3 Camera::getPosition() const {
    return target - glm::vec3(
        distance * cos(glm::radians(pitch)) * cos(glm::radians(yaw)),
        distance * sin(glm::radians(pitch)),
        distance * cos(glm::radians(pitch)) * sin(glm::radians(yaw))
    );
}

glm::mat4 Camera::getViewMatrix() const {
    return Math::lookAt(getPosition(), target, glm::vec3(0, 1, 0));
}