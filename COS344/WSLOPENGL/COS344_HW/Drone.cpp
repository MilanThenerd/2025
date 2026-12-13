#define GLM_ENABLE_EXPERIMENTAL
#include "Drone.h"
#include <glm/gtx/quaternion.hpp>
#include <iostream>

Drone::Drone(std::vector<GLfloat> bodyVertices, std::vector<GLfloat> bodyColor) {
    body = std::make_unique<Polyhedrons>(bodyVertices, bodyColor, std::vector<GLfloat>());
    bodyOffset = glm::vec3(-4.0f, 0, 0);
    updateTransforms();
}

Drone::Drone(std::unique_ptr<Polyhedrons> bodyMesh) {
    body = std::move(bodyMesh);
    bodyOffset = glm::vec3(0.0f, 0.0f, 0.0f); // Fixed: Set offset to zero so camera targets drone correctly
    updateTransforms();
}

Drone::~Drone() {
    // delete body;
}

void Drone::rebuildOrientation() {
    right = glm::normalize(glm::cross(up, forward));
    up = glm::normalize(glm::cross(forward, right));
    forward = glm::normalize(forward);
}

void Drone::rotateLocal(const glm::vec3& axis, float degrees) {
    float radians = glm::radians(degrees);
    float cosA = cos(radians);
    float sinA = sin(radians);

    glm::vec3 newForward = forward * cosA + glm::cross(up, axis) * sinA;
    glm::vec3 newUp = up * cosA + glm::cross(forward, axis) * sinA;

    forward = newForward;
    up = newUp;
    rebuildOrientation();
}

void Drone::updateTransforms() {
    static glm::mat4 lastTransform;
    glm::mat4 transform = buildTransformMatrix();

    if (transform != lastTransform) {
        glm::mat4 bodyTransform = transform;
        bodyTransform = Math::translate(bodyTransform, bodyOffset);
        // Adjust or remove rotations to display the drone properly
        // No rotations needed if the model is already properly oriented
        body->setTransformation(bodyTransform);
        lastTransform = transform;
    }
}

void Drone::upload() {
    body->upload();
}

void Drone::draw() {
    body->draw();
}

void Drone::draw(GLuint useTextureUniform, GLuint diffuseTextureUniform) {
    body->draw(useTextureUniform, diffuseTextureUniform);
}

glm::mat4 Drone::buildTransformMatrix() {
    rebuildOrientation();

    glm::mat4 transform = glm::mat4(1.0f);
    transform = Math::translate(transform, position);

    glm::mat4 orientation(
        glm::vec4(right, 0.0f),
        glm::vec4(up, 0.0f),
        glm::vec4(forward, 0.0f),
        glm::vec4(0.0f, 0.0f, 0.0f, 1.0f));

    transform = transform * orientation;
    return transform;
}

void Drone::faceMovementDirection(const glm::vec3& moveDirection, float deltaTime, float rotationSpeed) {
    // This method is no longer used for automatic orientation as drone now aligns with the camera
    // However, we keep it for compatibility with existing code
    updateTransforms();
}

void Drone::pitch(float degrees, bool updateTransform) {
    float radians = glm::radians(degrees);
    glm::mat4 rotation = Math::rotate(glm::mat4(1.0f), radians, right);
    forward = glm::vec3(rotation * glm::vec4(forward, 0.0f));
    up = glm::vec3(rotation * glm::vec4(up, 0.0f));
    if (updateTransform)
        updateTransforms();
}

void Drone::yaw(float degrees, bool updateTransform) {
    rotateLocal(forward, degrees);
    if (updateTransform)
        updateTransforms();
}

void Drone::roll(float degrees, bool updateTransform) {
    rotateLocal(up, degrees);
    if (updateTransform)
        updateTransforms();
}

void Drone::resetOrientation() {
    forward = glm::vec3(0.0f, 0.0f, -1.0f);
    up = glm::vec3(0.0f, 1.0f, 0.0f);
    right = glm::vec3(1.0f, 0.0f, 0.0f);
    position = glm::vec3(0.0f);
    updateTransforms();
}

void Drone::move(glm::vec3 movement) {
    position += movement;
    
    // Store the movement direction for applying tilt
    if (glm::length(movement) > 0.01f) {
        lastMoveDirection = glm::normalize(movement);
        // Apply tilt based on movement direction
        applyTiltBasedOnMovement(lastMoveDirection);
    } else {
        // If not moving, return to level orientation
        applyTiltBasedOnMovement(glm::vec3(0.0f));
    }
    
    updateTransforms();
}

void Drone::applyTiltBasedOnMovement(const glm::vec3& moveDirection) {
    // Reset to standard orientation first
    glm::vec3 worldUp = glm::vec3(0.0f, 1.0f, 0.0f);
    
    // Save the original forward direction to maintain after tilting
    glm::vec3 originalForward = forward;
    originalForward.y = 0.0f;
    originalForward = glm::normalize(originalForward);
    
    // Also save the original right vector
    glm::vec3 originalRight = glm::normalize(glm::cross(worldUp, originalForward));
    
    if (glm::length(moveDirection) < 0.01f) {
        // If no movement, reset to level orientation but maintain forward direction
        up = worldUp;
        forward = originalForward;
        right = originalRight;
        rebuildOrientation();
        return;
    }
    
    // Calculate the horizontal component of the movement direction
    glm::vec3 horizontalMove = moveDirection;
    horizontalMove.y = 0.0f;
    
    if (glm::length(horizontalMove) > 0.01f) {
        horizontalMove = glm::normalize(horizontalMove);
        
        // Debug movement components
        std::cout << "Movement: " << horizontalMove.x << ", " << horizontalMove.y << ", " << horizontalMove.z << std::endl;
        std::cout << "Forward: " << originalForward.x << ", " << originalForward.y << ", " << originalForward.z << std::endl;
        
        // Calculate the movement components relative to drone's orientation
        // Project movement onto the drone's forward and right vectors
        float forwardComponent = glm::dot(horizontalMove, originalForward);
        float rightComponent = glm::dot(horizontalMove, originalRight);
        
        // Debug components
        std::cout << "Forward component: " << forwardComponent << std::endl;
        std::cout << "Right component: " << rightComponent << std::endl;
        
        // Forward/backward tilt (pitch around X-axis)
        // Moving forward should tilt nose down (negative pitch)
        // Use a stronger multiplier for X-axis tilt to make it more visible
        float pitchAngle = -forwardComponent * maxTiltAngle * 1.5f; // Negative because forward tilts nose down
        
        // Left/right tilt (roll around Z-axis) 
        // Moving right should tilt right side down (positive roll)
        float rollAngle = rightComponent * maxTiltAngle; // Positive when moving right
        
        // Debug angles
        std::cout << "Pitch angle: " << pitchAngle << std::endl;
        std::cout << "Roll angle: " << rollAngle << std::endl;
        
        // --- MODIFIED PART ---
        // Start with the horizontal forward and world up
        forward = originalForward;
        up = worldUp;

        // Apply pitch (rotation around the current right vector)
        if (pitchAngle != 0.0f) {
            glm::quat pitchQuat = glm::angleAxis(glm::radians(pitchAngle), glm::normalize(glm::cross(up, forward))); // Use current right
            forward = glm::normalize(pitchQuat * forward);
            up = glm::normalize(pitchQuat * up);
        }

        // Apply roll (rotation around the new forward vector after pitch)
        if (rollAngle != 0.0f) {
            glm::quat rollQuat = glm::angleAxis(glm::radians(rollAngle), forward); // Use the new forward
            up = glm::normalize(rollQuat * up);
            // Forward is intentionally not changed by roll to maintain heading
        }
        
        // Rebuild right based on the new forward and up
        right = glm::normalize(glm::cross(up, forward));
        
        // Ensure that forward is still mostly horizontal, but allows for some pitch
        // You might need to refine this based on desired visual behavior
        // If you want the drone to purely tilt without changing its horizontal heading,
        // then the originalForward for movement calculation is good, but the
        // drone's actual 'forward' needs to be derived.
        // For a drone that always faces the camera horizontally, and tilts around that,
        // the original `setForwardDirection` should set the base `forward`,
        // and `applyTiltBasedOnMovement` should then tilt around that base.
        // The current implementation is close to this.
        // The key is that `forward` should be what the drone points at, and `up` its 'ceiling' direction.

    }
    rebuildOrientation(); // Ensure orthogonality
}

void Drone::setForwardDirection(const glm::vec3& newForward) {
    // Set the drone's forward vector to match the given direction (typically camera's forward)
    // but keep it in the horizontal plane
    forward = glm::normalize(newForward);
    
    // Ensure forward is horizontal (y component is 0)
    forward.y = 0.0f;
    if (glm::length(forward) < 0.01f) {
        // If forward vector becomes too small after removing y component,
        // use the default forward direction
        forward = glm::vec3(0.0f, 0.0f, -1.0f);
    }
    forward = glm::normalize(forward);
    
    // Rebuild orientation will be called in updateTransforms or by the tilt application
    // We don't call rebuildOrientation here because the tilt should be applied first
    updateTransforms();
}

// Getters
glm::vec3 Drone::getPosition() const { return position; }
glm::vec3 Drone::getForward() const { return forward; }
glm::vec3 Drone::getUp() const { return up; }
glm::vec3 Drone::getRight() const { return right; }

// Lighting functions
void Drone::toggleLights() { lightsOn = !lightsOn; }
void Drone::setLightColor(float r, float g, float b) { lightColor = glm::vec3(r, g, b); }
void Drone::setLightIntensity(float intensity) { lightIntensity = intensity; }
void Drone::setLightPosition(glm::vec3 pos) { lightOffset = pos; }
glm::vec3 Drone::getLightPosition() const { return position; }
glm::vec3 Drone::getLightDirection() const { return glm::normalize(forward - glm::vec3(0.0f, -0.25f, 0.0f)); }
bool Drone::areLightsOn() const { return lightsOn; }
glm::vec3 Drone::getLightColor() const { return lightColor * lightIntensity; }
void Drone::setLightRange(float range) { lightRange = range; }
float Drone::getLightRange() const { return lightRange; }
void Drone::setLightCutoff(float degrees) { lightCutoffAngle = degrees; }
float Drone::getLightCutoff() const { return lightCutoffAngle; }