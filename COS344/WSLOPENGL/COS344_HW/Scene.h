#ifndef SCENE_H
#define SCENE_H

#include <GL/glew.h>
#include <GLFW/glfw3.h>
#include <glm/glm.hpp>
#include <vector>
#include <memory>
#include "Polyhedrons.h"
#include "Drone.h"
#include "Camera.h"
#include "ModelLoader.h"
#include "Texture.h"

class Scene {
private:
    std::unique_ptr<Drone> drone;
    std::unique_ptr<Camera> camera;
    std::vector<std::unique_ptr<Polyhedrons>> icoModel;
    std::vector<std::unique_ptr<Polyhedrons>> sceneObjects;
    std::unique_ptr<ModelLoader> modelLoader;

    GLuint programID;
    GLuint matrixID;
    GLuint modelID;
    glm::mat4 projection;
    
    // Texture support
    GLuint diffuseTextureID;
    GLuint useTextureID;

    // Directional sunlight parameters
    glm::vec3 sunDirection;
    glm::vec4 sunColor;
    bool sunEnabled;
    
    // Day/Night mode
    bool isDayMode = true;
    glm::vec4 daySunColor = glm::vec4(1.0f, 0.9f, 0.7f, 1.0f);  // Warm daylight
    glm::vec4 nightSunColor = glm::vec4(0.6f, 0.7f, 1.0f, 0.4f); // Cold moonlight, reduced intensity
    glm::vec3 dayAmbient = glm::vec3(0.4f, 0.4f, 0.4f);          // Normal day ambient
    glm::vec3 nightAmbient = glm::vec3(0.2f, 0.25f, 0.35f);      // Blue-tinted night ambient
    glm::vec3 dayClearColor = glm::vec3(0.5f, 0.7f, 0.9f);       // Light blue day sky
    glm::vec3 nightClearColor = glm::vec3(0.02f, 0.02f, 0.08f);  // Dark night sky
    
    // Shadow mapping
    GLuint shadowMapFBO;
    GLuint shadowMapID;
    GLuint depthMapTexture;
    GLuint shadowMapProgramID;
    const unsigned int SHADOW_WIDTH = 8192;  // Increased from 4096 for higher resolution shadows
    const unsigned int SHADOW_HEIGHT = 8192; // Increased from 4096 for higher resolution shadows
    bool shadowsEnabled = true;

    double lastInputTime = 0.0;
    const double inputInterval = 5.0 / 60.0;

    void handleLighting();
    void initShadowMap();
    void renderShadowMap();
    glm::mat4 calculateLightSpaceMatrix();

public:
    Scene();
    ~Scene();

    void init();
    void render();
    void handleInput(GLFWwindow* window, float deltaTime);
    
    Camera* getCamera() const { return camera.get(); }
    Drone* getDrone() const { return drone.get(); }
};

#endif // SCENE_H