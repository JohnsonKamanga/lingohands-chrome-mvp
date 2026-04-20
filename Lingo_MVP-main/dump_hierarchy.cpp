#include <iostream>
#include <set>
#include <assimp/Importer.hpp>
#include <assimp/scene.h>
#include <assimp/postprocess.h>

// Collect all unique bone names that actually have vertex weights across ALL meshes
void CollectWeightedBones(const aiScene* scene, std::set<std::string>& weightedBones) {
    for (unsigned int m = 0; m < scene->mNumMeshes; ++m) {
        aiMesh* mesh = scene->mMeshes[m];
        for (unsigned int b = 0; b < mesh->mNumBones; ++b) {
            weightedBones.insert(mesh->mBones[b]->mName.C_Str());
        }
    }
}

void PrintHierarchy(aiNode* node, const std::set<std::string>& weightedBones, int depth) {
    if (!node) return;
    for (int i = 0; i < depth; ++i) std::cout << "  ";

    bool hasWeights = weightedBones.count(node->mName.C_Str()) > 0;
    std::cout << "- " << node->mName.C_Str();
    if (hasWeights) std::cout << "  [BONE - has vertex weights]";
    std::cout << "\n";

    for (unsigned int i = 0; i < node->mNumChildren; ++i)
        PrintHierarchy(node->mChildren[i], weightedBones, depth + 1);
}

int main(int argc, char** argv) {
    if (argc < 2) {
        std::cerr << "Usage: " << argv[0] << " <model_path>\n";
        return -1;
    }
    Assimp::Importer importer;
    const aiScene* scene = importer.ReadFile(argv[1], aiProcess_Triangulate);
    if (!scene || !scene->mRootNode) {
        std::cerr << "Failed: " << importer.GetErrorString() << "\n";
        return -1;
    }

    std::set<std::string> weightedBones;
    CollectWeightedBones(scene, weightedBones);

    std::cout << "Total unique weighted bones: " << weightedBones.size() << "\n\n";
    std::cout << "Full node hierarchy (bones marked):\n";
    PrintHierarchy(scene->mRootNode, weightedBones, 0);

    std::cout << "\n--- All weighted bones (alphabetical) ---\n";
    for (auto& b : weightedBones)
        std::cout << "  " << b << "\n";

    return 0;
}
