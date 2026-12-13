#include "ModelLoader.h"
#include <iostream>
#include <filesystem>

ModelLoader::ModelLoader() {}

ModelLoader::~ModelLoader() {
    for (auto& mesh : meshes) {
        glDeleteVertexArrays(1, &mesh.VAO);
        glDeleteBuffers(1, &mesh.VBO);
        glDeleteBuffers(1, &mesh.EBO);
    }
}

bool ModelLoader::loadModel(const std::string& path) {
    // Clear previous meshes to avoid accumulating meshes from different models
    meshes.clear();
    
    Assimp::Importer importer;
    const aiScene* scene = importer.ReadFile(path, 
        aiProcess_Triangulate | 
        aiProcess_GenNormals | 
        aiProcess_FlipUVs);

    if (!scene || scene->mFlags & AI_SCENE_FLAGS_INCOMPLETE || !scene->mRootNode) {
        std::cout << "Assimp error: " << importer.GetErrorString() << std::endl;
        return false;
    }

    directory = std::filesystem::path(path).parent_path().string();
    processNode(scene->mRootNode, scene);
    return true;
}

void ModelLoader::processNode(aiNode* node, const aiScene* scene) {
    // Process all meshes in the current node
    for (unsigned int i = 0; i < node->mNumMeshes; i++) {
        aiMesh* mesh = scene->mMeshes[node->mMeshes[i]];
        meshes.push_back(processMesh(mesh, scene));
    }

    // Process children nodes
    for (unsigned int i = 0; i < node->mNumChildren; i++) {
        processNode(node->mChildren[i], scene);
    }
}

Mesh ModelLoader::processMesh(aiMesh* mesh, const aiScene* scene) {
    Mesh result;

    // Process vertices
    for (unsigned int i = 0; i < mesh->mNumVertices; i++) {
        Vertex vertex;
        
        // Position
        vertex.position.x = mesh->mVertices[i].x;
        vertex.position.y = mesh->mVertices[i].y;
        vertex.position.z = mesh->mVertices[i].z;

        // Normals
        if (mesh->HasNormals()) {
            vertex.normal.x = mesh->mNormals[i].x;
            vertex.normal.y = mesh->mNormals[i].y;
            vertex.normal.z = mesh->mNormals[i].z;
        }

        // Texture coordinates
        if (mesh->mTextureCoords[0]) {
            vertex.texCoords.x = mesh->mTextureCoords[0][i].x;
            vertex.texCoords.y = mesh->mTextureCoords[0][i].y;
        } else {
            vertex.texCoords = glm::vec2(0.0f, 0.0f);
        }

        result.vertices.push_back(vertex);
    }

    // Process indices
    for (unsigned int i = 0; i < mesh->mNumFaces; i++) {
        aiFace face = mesh->mFaces[i];
        for (unsigned int j = 0; j < face.mNumIndices; j++) {
            result.indices.push_back(face.mIndices[j]);
        }
    }

    // Process material if available
    if (mesh->mMaterialIndex >= 0) {
        aiMaterial* material = scene->mMaterials[mesh->mMaterialIndex];
        
        // Get diffuse texture
        aiString texturePath;
        if (material->GetTexture(aiTextureType_DIFFUSE, 0, &texturePath) == AI_SUCCESS) {
            result.diffuseTexturePath = directory + "/" + std::string(texturePath.C_Str());
        }
        
        // Get diffuse color
        aiColor3D color;
        if (material->Get(AI_MATKEY_COLOR_DIFFUSE, color) == AI_SUCCESS) {
            result.diffuseColor = glm::vec3(color.r, color.g, color.b);
        }
    }

    // Generate default colors (can be modified later)
    generateColors(result, result.diffuseColor);

    // Setup mesh buffers
    result.setupMesh();

    return result;
}

void ModelLoader::generateColors(Mesh& mesh, const glm::vec3& color) {
    mesh.colors.clear();
    for (size_t i = 0; i < mesh.vertices.size(); i++) {
        mesh.colors.push_back(color.r);
        mesh.colors.push_back(color.g);
        mesh.colors.push_back(color.b);
        mesh.colors.push_back(1.0f); // Alpha
    }
}

void Mesh::setupMesh() {
    glGenVertexArrays(1, &VAO);
    glGenBuffers(1, &VBO);
    glGenBuffers(1, &EBO);

    glBindVertexArray(VAO);

    // Vertex data
    glBindBuffer(GL_ARRAY_BUFFER, VBO);
    glBufferData(GL_ARRAY_BUFFER, vertices.size() * sizeof(Vertex), &vertices[0], GL_STATIC_DRAW);

    // Index data
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, EBO);
    glBufferData(GL_ELEMENT_ARRAY_BUFFER, indices.size() * sizeof(unsigned int), &indices[0], GL_STATIC_DRAW);

    // Vertex positions
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vertex), (void*)0);

    // Vertex normals
    glEnableVertexAttribArray(1);
    glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vertex), (void*)offsetof(Vertex, normal));

    // Vertex texture coords
    glEnableVertexAttribArray(2);
    glVertexAttribPointer(2, 2, GL_FLOAT, GL_FALSE, sizeof(Vertex), (void*)offsetof(Vertex, texCoords));

    // Color data in a separate buffer
    GLuint colorVBO;
    glGenBuffers(1, &colorVBO);
    glBindBuffer(GL_ARRAY_BUFFER, colorVBO);
    glBufferData(GL_ARRAY_BUFFER, colors.size() * sizeof(GLfloat), &colors[0], GL_STATIC_DRAW);
    
    glEnableVertexAttribArray(3);
    glVertexAttribPointer(3, 4, GL_FLOAT, GL_FALSE, 0, (void*)0);

    glBindVertexArray(0);
}

std::unique_ptr<Polyhedrons> ModelLoader::meshToPolyhedron(const Mesh& mesh, const glm::vec3& color) {
    std::vector<GLfloat> vertices;
    std::vector<GLfloat> normals;
    std::vector<GLfloat> colors;
    std::vector<GLfloat> texCoords;

    // Convert indexed mesh to flat arrays for Polyhedrons
    for (unsigned int i = 0; i < mesh.indices.size(); i++) {
        unsigned int index = mesh.indices[i];
        const Vertex& vertex = mesh.vertices[index];

        // Add vertex position
        vertices.push_back(vertex.position.x);
        vertices.push_back(vertex.position.y);
        vertices.push_back(vertex.position.z);

        // Add normal
        normals.push_back(vertex.normal.x);
        normals.push_back(vertex.normal.y);
        normals.push_back(vertex.normal.z);

        // Add texture coordinates
        texCoords.push_back(vertex.texCoords.x);
        texCoords.push_back(vertex.texCoords.y);

        // Add color (RGB)
        colors.push_back(color.r);
        colors.push_back(color.g);
        colors.push_back(color.b);
    }

    return std::make_unique<Polyhedrons>(vertices, colors, normals, texCoords);
}

std::vector<std::unique_ptr<Polyhedrons>> ModelLoader::loadModelAsPolyhedrons(const std::string& path, const glm::vec3& color) {
    std::vector<std::unique_ptr<Polyhedrons>> polyhedrons;
    
    if (!loadModel(path)) {
        return polyhedrons;
    }

    // Convert each mesh to a Polyhedrons object
    for (const auto& mesh : meshes) {
        auto poly = meshToPolyhedron(mesh, color);
        if (poly) {
            polyhedrons.push_back(std::move(poly));
        }
    }

    return polyhedrons;
}

std::vector<std::unique_ptr<Polyhedrons>> ModelLoader::loadModelWithMTL(const std::string& path) {
    std::vector<std::unique_ptr<Polyhedrons>> polyhedrons;
    
    if (!loadModel(path)) {
      std::cout << "Failed to load model: " << path << std::endl;
      return polyhedrons;
    }

    // Convert each mesh to a Polyhedrons object with MTL textures
    for (const auto& mesh : meshes) {
        auto poly = meshToPolyhedron(mesh, mesh.diffuseColor);
        if (poly) {
            // Apply texture from MTL if available
            if (!mesh.diffuseTexturePath.empty()) {
                poly->setTexture(mesh.diffuseTexturePath);
                std::cout << "Applied MTL texture: " << mesh.diffuseTexturePath << std::endl;
            }
            polyhedrons.push_back(std::move(poly));
        }
    }

    return polyhedrons;
}