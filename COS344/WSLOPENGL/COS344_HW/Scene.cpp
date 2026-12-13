#include "Scene.h"
#include "shader.hpp"
#include "utils.h"
#include <iostream>

Scene::Scene() : camera(std::make_unique<Camera>()) {
    projection = Math::perspective(glm::radians(45.0f), 1.0f, 0.1f, 1000.0f);
    
    // Initialize directional sunlight (20-degree incidence angle)
    float sunAngle = glm::radians(20.0f);
    sunDirection = glm::normalize(glm::vec3(sin(sunAngle), -cos(sunAngle), 0.0f));
    sunColor = daySunColor; // Start in day mode
    sunEnabled = true;
}

Scene::~Scene() {
    glDeleteProgram(programID);
}

void Scene::init() {
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_CULL_FACE);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);

    programID = LoadShaders("./shaders/vertex.glsl", "./shaders/fragment.glsl");
    matrixID = glGetUniformLocation(programID, "MVP");
    modelID = glGetUniformLocation(programID, "model");
    
    // Get texture uniform locations
    diffuseTextureID = glGetUniformLocation(programID, "diffuseTexture");
    useTextureID = glGetUniformLocation(programID, "useTexture");

    // Initialize ModelLoader if not already initialized
    if (!modelLoader) {
        modelLoader = std::make_unique<ModelLoader>();
    }
    auto floorMeshes = modelLoader->loadModelWithMTL("./assets/full.obj");
    for (auto& mesh : floorMeshes) {
        mesh->upload();
        sceneObjects.push_back(std::move(mesh));  
    }

    auto droneMeshes = modelLoader->loadModelAsPolyhedrons("./assets/drone.obj", glm::vec3(0.7f, 0.1f, 0.1f));
    if (!droneMeshes.empty()) 
    {
        drone = std::make_unique<Drone>(std::move(droneMeshes[0]));
        drone->move(glm::vec3(0.0f, 0.0f, 0.0f));
        drone->upload();
    }
    // Initialize shadow mapping
    initShadowMap();
}

void Scene::initShadowMap() {
    // Load shadow mapping shader program
    shadowMapProgramID = LoadShaders("./shaders/shadowMap.vert", "./shaders/shadowMap.frag");
    
    // Create framebuffer object for rendering depth map
    glGenFramebuffers(1, &shadowMapFBO);
    
    // Create depth texture with higher precision
    glGenTextures(1, &depthMapTexture);
    glBindTexture(GL_TEXTURE_2D, depthMapTexture);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT32F, 
                 SHADOW_WIDTH, SHADOW_HEIGHT, 0, GL_DEPTH_COMPONENT, GL_FLOAT, NULL);
    
    // Use linear filtering for smoother shadows
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    
    // If outside shadow map projection, assume it's not in shadow
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_BORDER);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_BORDER);
    float borderColor[] = { 1.0f, 1.0f, 1.0f, 1.0f }; // White = no shadow
    glTexParameterfv(GL_TEXTURE_2D, GL_TEXTURE_BORDER_COLOR, borderColor);
    
    // Attach depth texture to FBO
    glBindFramebuffer(GL_FRAMEBUFFER, shadowMapFBO);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, depthMapTexture, 0);
    // Disable writes to color buffer since we're only using the depth buffer
    glDrawBuffer(GL_NONE);
    glReadBuffer(GL_NONE);
    
    // Check if framebuffer is complete
    if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) {
        std::cout << "Error: Framebuffer not complete!" << std::endl;
    }
    
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    
    // Get uniform locations for shadow mapping
    shadowMapID = glGetUniformLocation(programID, "shadowMap");
}

void Scene::handleInput(GLFWwindow* window, float deltaTime) {
    if (!drone) return;

    float speed = 5.0f * deltaTime;
    glm::vec3 moveDirection(0.0f);

    glm::vec3 cameraForward(
        cos(glm::radians(camera->getPitch())) * cos(glm::radians(camera->getYaw())),
        sin(glm::radians(camera->getPitch())),
        cos(glm::radians(camera->getPitch())) * sin(glm::radians(camera->getYaw()))
    );
    cameraForward = glm::normalize(cameraForward);
    
    // Get the horizontal component of camera forward vector (for drone orientation)
    glm::vec3 cameraForwardHorizontal = glm::normalize(glm::vec3(
        cos(glm::radians(camera->getYaw())),
        0.0f,
        sin(glm::radians(camera->getYaw()))
    ));

    if (glfwGetKey(window, GLFW_KEY_W) == GLFW_PRESS)
        moveDirection += cameraForward * speed;
    else if (glfwGetKey(window, GLFW_KEY_S) == GLFW_PRESS)
        moveDirection -= cameraForward * speed;
    if (glfwGetKey(window, GLFW_KEY_A) == GLFW_PRESS)
        moveDirection -= glm::normalize(glm::cross(cameraForward, glm::vec3(0.0f, 1.0f, 0.0f))) * speed;
    else if (glfwGetKey(window, GLFW_KEY_D) == GLFW_PRESS)
        moveDirection += glm::normalize(glm::cross(cameraForward, glm::vec3(0.0f, 1.0f, 0.0f))) * speed;
    
    if (glfwGetKey(window, GLFW_KEY_SPACE) == GLFW_PRESS)
        moveDirection.y += speed;
    else if (glfwGetKey(window, GLFW_KEY_LEFT_SHIFT) == GLFW_PRESS)
        moveDirection.y -= speed;

    // Q and E no longer rotate the drone as it will always face camera direction
    // Keep them in the code just in case we want to add other functionality later
    if (glfwGetKey(window, GLFW_KEY_Q) == GLFW_PRESS) {
        // Q key functionality can be redefined
    }
    else if (glfwGetKey(window, GLFW_KEY_E) == GLFW_PRESS) {
        // E key functionality can be redefined
    }
        
    // Toggle shadows with the G key
    static bool gKeyPressed = false;
    if (glfwGetKey(window, GLFW_KEY_G) == GLFW_PRESS) {
        if (!gKeyPressed) {
            shadowsEnabled = !shadowsEnabled;
            gKeyPressed = true;
            std::cout << "Shadows " << (shadowsEnabled ? "enabled" : "disabled") << std::endl;
        }
    } else {
        gKeyPressed = false;
    }

    // Toggle day/night mode with the P key
    static bool pKeyPressed = false;
    if (glfwGetKey(window, GLFW_KEY_P) == GLFW_PRESS) {
        if (!pKeyPressed) {
            isDayMode = !isDayMode;
            sunColor = isDayMode ? daySunColor : nightSunColor;
            pKeyPressed = true;
            std::cout << (isDayMode ? "Day mode" : "Night mode") << " activated" << std::endl;
        }
    } else {
        pKeyPressed = false;
    }

    // Set drone's forward direction to match camera's horizontal forward direction
    drone->setForwardDirection(cameraForwardHorizontal);

    if (glm::length(moveDirection) > 0.0f) {
        moveDirection = glm::normalize(moveDirection) * speed;
        drone->move(moveDirection);
        // Don't call faceMovementDirection as we want to keep the drone aligned with camera
    } else {
        // When not moving, we still want to update the tilt to return to level
        drone->move(glm::vec3(0.0f));
    }

    camera->setTarget(drone->getPosition());

    double currentTime = glfwGetTime();
    if (currentTime - lastInputTime < inputInterval) {
        return;
    }
    lastInputTime = currentTime;

    if (glfwGetKey(window, GLFW_KEY_F) == GLFW_PRESS)
        drone->toggleLights();
}

void Scene::handleLighting() {
    // Spotlight from drone
    glm::vec3 lightPos = drone->getLightPosition();
    glm::vec4 lightColor = glm::vec4(1.5f, 1.5f, 1.5f, 1.0f) * 5.0f;
    glm::vec3 lightDir = drone->getLightDirection();
    glm::vec3 cameraPos = camera->getPosition();

    glUniform1i(glGetUniformLocation(programID, "lightEnabled"), drone->areLightsOn() ? 1 : 0);
    glUniform3f(glGetUniformLocation(programID, "lightPos"), lightPos.x, lightPos.y, lightPos.z);
    glUniform4f(glGetUniformLocation(programID, "lightColor"), lightColor.x, lightColor.y, lightColor.z, lightColor.w);
    glUniform3f(glGetUniformLocation(programID, "lightDirection"), lightDir.x, lightDir.y, lightDir.z);
    glUniform3f(glGetUniformLocation(programID, "camPos"), cameraPos.x, cameraPos.y, cameraPos.z);
    
    // Directional sunlight
    glUniform1i(glGetUniformLocation(programID, "sunEnabled"), sunEnabled ? 1 : 0);
    glUniform3f(glGetUniformLocation(programID, "sunDirection"), sunDirection.x, sunDirection.y, sunDirection.z);
    glUniform4f(glGetUniformLocation(programID, "sunColor"), sunColor.x, sunColor.y, sunColor.z, sunColor.w);
    
    // Dynamic ambient lighting based on day/night mode
    glm::vec3 currentAmbient = isDayMode ? dayAmbient : nightAmbient;
    glUniform3f(glGetUniformLocation(programID, "ambientColor"), currentAmbient.x, currentAmbient.y, currentAmbient.z);
}

glm::mat4 Scene::calculateLightSpaceMatrix() {
    // Define light space view and projection for the sun directional light
    float shadowDistance = 40.0f;
    float nearPlane = 1.0f;
    float farPlane = 50.0f;
    
    // Get the drone's position to center the shadow map on it
    glm::vec3 dronePosition = drone ? drone->getPosition() : glm::vec3(0.0f);
    
    // Position the light "camera" based on the sun direction and drone position
    glm::vec3 lightPos = dronePosition - sunDirection * shadowDistance; // Position light relative to drone
    glm::vec3 targetPos = dronePosition; // Look at the drone
    glm::vec3 up = glm::vec3(0.0f, 1.0f, 0.0f); // Up vector
    
    // Create view and projection matrices for the light's perspective
    glm::mat4 lightView = Math::lookAt(lightPos, targetPos, up);
    
    // Use a consistent ortho size for stable shadows - increased to cover more of the scene
    float orthoSize = 100.0f;  // Increased from 25.0f to cover larger area
    glm::mat4 lightProjection = Math::ortho(-orthoSize, orthoSize, -orthoSize, orthoSize, nearPlane, farPlane);
    
    return lightProjection * lightView;
}

void Scene::render() {
    // First render the shadow map from light's perspective
    if (shadowsEnabled) {
        renderShadowMap();
    }
    
    // Set clear color based on day/night mode
    glm::vec3 clearColor = isDayMode ? dayClearColor : nightClearColor;
    glClearColor(clearColor.r, clearColor.g, clearColor.b, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    glm::mat4 view = camera->getViewMatrix();
    glm::mat4 MVP = projection * view;

    glUniformMatrix4fv(matrixID, 1, GL_FALSE, &MVP[0][0]);
    glUniform3f(glGetUniformLocation(programID, "viewPos"), camera->getPosition().x, camera->getPosition().y, camera->getPosition().z);
    
    // Set light space matrix for shadow calculations
    glm::mat4 lightSpaceMatrix = calculateLightSpaceMatrix();
    glUniformMatrix4fv(glGetUniformLocation(programID, "lightSpaceMatrix"), 1, GL_FALSE, &lightSpaceMatrix[0][0]);
    
    // Bind shadow map texture
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, depthMapTexture);
    glUniform1i(shadowMapID, 0);
    glUniform1i(glGetUniformLocation(programID, "shadowsEnabled"), shadowsEnabled);
    
    glm::mat4 modelMatrix = drone->buildTransformMatrix();
    glUniformMatrix4fv(modelID, 1, GL_FALSE, &modelMatrix[0][0]);

    handleLighting();

    // Render opaque objects
    glDisable(GL_BLEND);
    glDepthMask(GL_TRUE);
    glEnable(GL_CULL_FACE);
    glCullFace(GL_BACK);
    glUniform1i(glGetUniformLocation(programID, "isOpaque"), 1);

    // Draw all scene objects
    for (const auto& object : sceneObjects) {
        glUniformMatrix4fv(modelID, 1, GL_FALSE, &object->getTransformationMatrix()[0][0]);
        object->draw(useTextureID, diffuseTextureID); // Use the new draw method with texture support
    }

    // Draw drone with texture support
    drone->draw(useTextureID, diffuseTextureID);
    glUseProgram(programID);
    //floorplan->draw();

    // Render transparent objects
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(GL_FALSE);
    glDisable(GL_CULL_FACE);
    glUniform1i(glGetUniformLocation(programID, "isOpaque"), 0);

    //glassWall->draw();

    // Reset state
    glDisable(GL_BLEND);
    glDepthMask(GL_TRUE);
    glEnable(GL_CULL_FACE);
}

void Scene::renderShadowMap() {
    // Save current viewport and face culling state
    GLint viewport[4];
    glGetIntegerv(GL_VIEWPORT, viewport);
    GLint cullFaceMode;
    glGetIntegerv(GL_CULL_FACE_MODE, &cullFaceMode);
    
    // Render to depth map
    glViewport(0, 0, SHADOW_WIDTH, SHADOW_HEIGHT);
    glBindFramebuffer(GL_FRAMEBUFFER, shadowMapFBO);
    glClear(GL_DEPTH_BUFFER_BIT);
    
    // Use front face culling to reduce self-shadowing
    glCullFace(GL_FRONT);
    
    // Use the shadow mapping shader
    glUseProgram(shadowMapProgramID);
    
    // Calculate and set the light's view-projection matrix
    glm::mat4 lightSpaceMatrix = calculateLightSpaceMatrix();
    glUniformMatrix4fv(glGetUniformLocation(shadowMapProgramID, "lightSpaceMatrix"), 1, GL_FALSE, &lightSpaceMatrix[0][0]);
    
    // Render scene objects to depth buffer
    for (const auto& object : sceneObjects) {
        // Set model matrix
        glm::mat4 modelMatrix = object->getTransformationMatrix();
        glUniformMatrix4fv(glGetUniformLocation(shadowMapProgramID, "model"), 1, GL_FALSE, &modelMatrix[0][0]);
        object->draw();
    }
    
    // Render drone to depth buffer
    if (drone) {
        glm::mat4 modelMatrix = drone->buildTransformMatrix();
        glUniformMatrix4fv(glGetUniformLocation(shadowMapProgramID, "model"), 1, GL_FALSE, &modelMatrix[0][0]);
        drone->draw();
    }
    
    // Reset viewport and restore previous culling state
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glViewport(viewport[0], viewport[1], viewport[2], viewport[3]);
    glCullFace(cullFaceMode); // Restore previous culling mode
    
    // Switch back to main shader program
    glUseProgram(programID);
}