#include <stdio.h>
#include <stdlib.h>
#include <GL/glew.h>
#include <GLFW/glfw3.h>
#include "Scene.h"

const char *getError() {
    const char *errorDescription;
    glfwGetError(&errorDescription);
    return errorDescription;
}

inline void startUpGLFW() {
    glewExperimental = true;
    if (!glfwInit()) {
        throw getError();
    }
}

inline void startUpGLEW() {
    glewExperimental = true;
    GLenum status = glewInit();
    // On Wayland GLFW uses EGL, and GLEW reports "no GLX display" even though
    // the OpenGL functions loaded fine.
    if (status != GLEW_OK && status != GLEW_ERROR_NO_GLX_DISPLAY) {
        glfwTerminate();
        throw (const char *)glewGetErrorString(status);
    }
}

inline GLFWwindow *setUp() {
    startUpGLFW();
    glfwWindowHint(GLFW_SAMPLES, 4);
    glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3);
    glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3);
    glfwWindowHint(GLFW_OPENGL_FORWARD_COMPAT, GL_TRUE);
    glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE);
    
    GLFWwindow *window = glfwCreateWindow(1500, 1500, "404 Not Found", NULL, NULL);
    if (window == NULL) {
        glfwTerminate();
        throw "Failed to open GLFW window.";
    }
    glfwMakeContextCurrent(window);
    startUpGLEW();
    return window;
}

Scene* scene = nullptr;

void mouseCallback(GLFWwindow* window, double xpos, double ypos) {
    if (scene && scene->getCamera()) {
        scene->getCamera()->mouseCallback(xpos, ypos);
    }
}

void scrollCallback(GLFWwindow* window, double xoffset, double yoffset) {
    if (scene && scene->getCamera()) {
        scene->getCamera()->scrollCallback(xoffset, yoffset);
    }
}

int main() {
    GLFWwindow *window;
    try {
        window = setUp();
    } catch (const char *e) {
        fprintf(stderr, "%s\n", e);
        return -1;
    }

    glfwSetWindowPos(window, 2000, 250);
    glfwSetCursorPosCallback(window, mouseCallback);
    glfwSetScrollCallback(window, scrollCallback);
    glfwSetInputMode(window, GLFW_CURSOR, GLFW_CURSOR_HIDDEN);

    scene = new Scene();
    scene->init();

    double lastTime = glfwGetTime();
    
    // Frame rate counter variables
    int frameCount = 0;
    double lastFPSTime = lastTime;

    do {
        float currentTime = glfwGetTime();
        float deltaTime = currentTime - lastTime;
        lastTime = currentTime;

        // Frame rate calculation
        frameCount++;
        if (currentTime - lastFPSTime >= 1.0) { // Update FPS every second
            double fps = frameCount / (currentTime - lastFPSTime);
            printf("FPS: %.1f\n", fps);
            frameCount = 0;
            lastFPSTime = currentTime;
        }

        scene->handleInput(window, deltaTime);
        scene->render();

        glfwSwapBuffers(window);
        glfwPollEvents();

    } while (glfwGetKey(window, GLFW_KEY_ESCAPE) != GLFW_PRESS && 
             !glfwWindowShouldClose(window));

    delete scene;
    glfwTerminate();
    return 0;
}