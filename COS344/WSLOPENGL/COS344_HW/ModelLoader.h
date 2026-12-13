#ifndef MODEL_LOADER_H
#define MODEL_LOADER_H

#include <GL/glew.h>
#include <assimp/Importer.hpp>
#include <assimp/scene.h>
#include <assimp/postprocess.h>
#include <string>
#include <vector>
#include <memory>
#include <glm/glm.hpp>
#include "Polyhedrons.h"

struct Vertex {
    glm::vec3 position;
    glm::vec3 normal;
    glm::vec2 texCoords;
};

struct Mesh {
    std::vector<Vertex> vertices;
    std::vector<unsigned int> indices;
    std::vector<GLfloat> colors;
    GLuint VAO, VBO, EBO;
    
    // Material information
    std::string diffuseTexturePath;
    glm::vec3 diffuseColor = glm::vec3(0.8f, 0.8f, 0.8f);

    void setupMesh();
};

class ModelLoader {
public:
    ModelLoader();
    ~ModelLoader();

    bool loadModel(const std::string& path);
    const std::vector<Mesh>& getMeshes() const { return meshes; }
    
    // Convert a mesh to a Polyhedrons object
    std::unique_ptr<Polyhedrons> meshToPolyhedron(const Mesh& mesh, const glm::vec3& color = glm::vec3(0.8f, 0.8f, 0.8f));
    
    // Load model directly as Polyhedrons objects
    std::vector<std::unique_ptr<Polyhedrons>> loadModelAsPolyhedrons(const std::string& path, const glm::vec3& color = glm::vec3(0.8f, 0.8f, 0.8f));
    
    // Load model with automatic MTL texture support
    std::vector<std::unique_ptr<Polyhedrons>> loadModelWithMTL(const std::string& path);

private:
    void processNode(aiNode* node, const aiScene* scene);
    Mesh processMesh(aiMesh* mesh, const aiScene* scene);
    void generateColors(Mesh& mesh, const glm::vec3& color);

    std::vector<Mesh> meshes;
    std::string directory;
};

#endif // MODEL_LOADER_H