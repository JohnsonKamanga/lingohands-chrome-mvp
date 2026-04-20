#pragma once

#include <glm/glm.hpp>
#include <glm/gtc/matrix_transform.hpp>
#include <glm/gtx/quaternion.hpp>
#include <map>
#include <set>
#include <vector>
#include <string>
#include <iostream>
#include "model.h"

// ------------------------------------------------------------------
// BoneNode: one joint in the skeleton tree
// ------------------------------------------------------------------
struct BoneNode {
    std::string             name;
    glm::mat4               localBindTransform; // rest-pose local (parent-space)
    glm::mat4               globalTransform;    // written each frame by FK
    BoneNode*               parent;
    std::vector<BoneNode*>  children;

    BoneNode(const std::string& n)
        : name(n), localBindTransform(1.0f), globalTransform(1.0f), parent(nullptr) {}
};

// ------------------------------------------------------------------
// HierarchicalAnimator
//
//  Correct standard skinning math:
//    localBind[i]  = offsetMatrix[parent] * inv(offsetMatrix[i])
//    localAnim[i]  = localBind[i] * R[i]                (R = identity at rest)
//    globalAnim[i] = globalAnim[parent] * localAnim[i]
//    finalMatrix[i]= globalAnim[i] * offsetMatrix[i]
//
//  Bones that are registered but not reachable from the FK root
//  (i.e. not properly wired in setupHierarchy) fall back to
//  Identity → no vertex deformation → they stay at bind pose.
// ------------------------------------------------------------------
class HierarchicalAnimator {
private:
    std::map<std::string, glm::mat4>   manualRotations;
    std::map<std::string, BoneNode*>   boneNodes;
    std::set<std::string>              visitedBones;   // set during FK traversal
    std::vector<glm::mat4>             finalBoneMatrices;
    bool                               debugPrinted = false;
    Model*                             model;
    BoneNode*                          rootBone;

    // ----------------------------------------------------------------
    // Wire up the exact hierarchy found in the .glb
    // (from DumpHierarchy run on 684c0f35-...glb)
    // ----------------------------------------------------------------
    void setupHierarchy() {
        auto link = [&](const std::string& parent, const std::string& child) {
            auto pit = boneNodes.find(parent);
            auto cit = boneNodes.find(child);
            if (pit != boneNodes.end() && cit != boneNodes.end()) {
                pit->second->children.push_back(cit->second);
                cit->second->parent = pit->second;
            }
        };

        // ---- Spine ----
        link("Hips",   "Spine");
        link("Spine",  "Spine1");
        link("Spine1", "Spine2");
        link("Spine2", "Neck");
        link("Neck",   "Head");
        link("Head",   "HeadTop_End");
        link("Head",   "LeftEye");
        link("Head",   "RightEye");

        // ---- Left arm ----
        link("Spine2",       "LeftShoulder");
        link("LeftShoulder", "LeftArm");
        link("LeftArm",      "LeftForeArm");
        link("LeftForeArm",  "LeftHand");

        link("LeftHand", "LeftHandThumb1");
        link("LeftHandThumb1", "LeftHandThumb2");
        link("LeftHandThumb2", "LeftHandThumb3");
        link("LeftHandThumb3", "LeftHandThumb4");

        link("LeftHand", "LeftHandIndex1");
        link("LeftHandIndex1", "LeftHandIndex2");
        link("LeftHandIndex2", "LeftHandIndex3");
        link("LeftHandIndex3", "LeftHandIndex4");

        link("LeftHand", "LeftHandMiddle1");
        link("LeftHandMiddle1", "LeftHandMiddle2");
        link("LeftHandMiddle2", "LeftHandMiddle3");
        link("LeftHandMiddle3", "LeftHandMiddle4");

        link("LeftHand", "LeftHandRing1");
        link("LeftHandRing1", "LeftHandRing2");
        link("LeftHandRing2", "LeftHandRing3");
        link("LeftHandRing3", "LeftHandRing4");

        link("LeftHand", "LeftHandPinky1");
        link("LeftHandPinky1", "LeftHandPinky2");
        link("LeftHandPinky2", "LeftHandPinky3");
        link("LeftHandPinky3", "LeftHandPinky4");

        // ---- Right arm ----
        link("Spine2",        "RightShoulder");
        link("RightShoulder", "RightArm");
        link("RightArm",      "RightForeArm");
        link("RightForeArm",  "RightHand");

        link("RightHand", "RightHandThumb1");
        link("RightHandThumb1", "RightHandThumb2");
        link("RightHandThumb2", "RightHandThumb3");
        link("RightHandThumb3", "RightHandThumb4");

        link("RightHand", "RightHandIndex1");
        link("RightHandIndex1", "RightHandIndex2");
        link("RightHandIndex2", "RightHandIndex3");
        link("RightHandIndex3", "RightHandIndex4");

        link("RightHand", "RightHandMiddle1");
        link("RightHandMiddle1", "RightHandMiddle2");
        link("RightHandMiddle2", "RightHandMiddle3");
        link("RightHandMiddle3", "RightHandMiddle4");

        link("RightHand", "RightHandRing1");
        link("RightHandRing1", "RightHandRing2");
        link("RightHandRing2", "RightHandRing3");
        link("RightHandRing3", "RightHandRing4");

        link("RightHand", "RightHandPinky1");
        link("RightHandPinky1", "RightHandPinky2");
        link("RightHandPinky2", "RightHandPinky3");
        link("RightHandPinky3", "RightHandPinky4");

        // ---- Left leg ----
        link("Hips",      "LeftUpLeg");
        link("LeftUpLeg", "LeftLeg");
        link("LeftLeg",   "LeftFoot");
        link("LeftFoot",  "LeftToeBase");
        link("LeftToeBase", "LeftToe_End");

        // ---- Right leg ----
        link("Hips",       "RightUpLeg");
        link("RightUpLeg", "RightLeg");
        link("RightLeg",   "RightFoot");
        link("RightFoot",  "RightToeBase");
        link("RightToeBase", "RightToe_End");
    }

    // ----------------------------------------------------------------
    // Compute local rest-pose transforms from offset matrices:
    //   localBind[i] = offsetMatrix[parent] * inv(offsetMatrix[i])
    //   For root (no parent in boneMap): localBind = inv(offsetMatrix[i])
    // ----------------------------------------------------------------
    void computeLocalBindTransforms() {
        auto& boneMap = model->GetBoneInfoMap();
        for (auto& [name, node] : boneNodes) {
            auto it = boneMap.find(name);
            if (it == boneMap.end()) continue;

            glm::mat4 invOffset = glm::inverse(it->second.offset);

            if (node->parent) {
                auto pit = boneMap.find(node->parent->name);
                if (pit != boneMap.end()) {
                    // localBind = inv(globalBind[parent]) * globalBind[i]
                    //           = offset[parent] * inv(offset[i])
                    node->localBindTransform = pit->second.offset * invOffset;
                } else {
                    node->localBindTransform = invOffset;
                }
            } else {
                // Root bone — localBind is just the global bind transform
                node->localBindTransform = invOffset;
            }
        }
    }

    void buildBoneHierarchy() {
        auto& boneMap = model->GetBoneInfoMap();

        // Create a BoneNode for every bone registered in the model
        for (auto& [name, info] : boneMap)
            boneNodes[name] = new BoneNode(name);

        setupHierarchy();
        computeLocalBindTransforms();

        rootBone = boneNodes.count("Hips") ? boneNodes["Hips"] : nullptr;
    }

    // ----------------------------------------------------------------
    // Recursive FK pass — marks each visited bone
    // ----------------------------------------------------------------
    void updateGlobalTransforms(BoneNode* node, const glm::mat4& parentGlobal) {
        if (!node) return;
        visitedBones.insert(node->name);

        // Extra rotation for this bone (identity if none set)
        glm::mat4 R = glm::mat4(1.0f);
        auto rit = manualRotations.find(node->name);
        if (rit != manualRotations.end())
            R = rit->second;

        // localAnim = localBind * R  (R on top of rest pose)
        glm::mat4 localAnim = node->localBindTransform * R;
        node->globalTransform = parentGlobal * localAnim;

        for (BoneNode* child : node->children)
            updateGlobalTransforms(child, node->globalTransform);
    }

public:
    explicit HierarchicalAnimator(Model* m) : model(m), rootBone(nullptr) {
        finalBoneMatrices.resize(100, glm::mat4(1.0f));
        buildBoneHierarchy();
    }

    ~HierarchicalAnimator() {
        for (auto& [name, node] : boneNodes) delete node;
    }

    // Euler angles in degrees
    void SetBoneRotation(const std::string& boneName, glm::vec3 eulerDeg) {
        glm::mat4 R = glm::mat4(1.0f);
        R = glm::rotate(R, glm::radians(eulerDeg.x), glm::vec3(1, 0, 0));
        R = glm::rotate(R, glm::radians(eulerDeg.y), glm::vec3(0, 1, 0));
        R = glm::rotate(R, glm::radians(eulerDeg.z), glm::vec3(0, 0, 1));
        manualRotations[boneName] = R;
        std::cout << "[Animator] SetBoneRotation(euler): " << boneName << "\n";
    }

    // Quaternion
    void SetBoneRotation(const std::string& boneName, glm::quat q) {
        manualRotations[boneName] = glm::mat4_cast(q);
        std::cout << "[Animator] SetBoneRotation(quat): " << boneName << "\n";
    }

    void ResetAllBones() {
        manualRotations.clear();
        std::cout << "[Animator] Reset all bones\n";
    }

    void PrintAvailableBones() {
        auto& boneMap = model->GetBoneInfoMap();
        std::cout << "[Animator] Available bones:\n";
        for (auto& [name, info] : boneMap)
            std::cout << "  - " << name << " (ID " << info.id << ")\n";
    }

    // ----------------------------------------------------------------
    // Called every frame
    // ----------------------------------------------------------------
    void UpdateAnimation(float /*dt*/) {
        auto& boneMap = model->GetBoneInfoMap();

        // 1. Start with identity for everything (= safe bind-pose fallback)
        std::fill(finalBoneMatrices.begin(), finalBoneMatrices.end(), glm::mat4(1.0f));
        visitedBones.clear();

        // 2. Forward-kinematics from root
        if (rootBone)
            updateGlobalTransforms(rootBone, glm::mat4(1.0f));

        // 3. Write final skinning matrices ONLY for FK-visited bones
        //    finalMatrix[i] = globalAnim[i] * offsetMatrix[i]
        for (auto& [boneName, node] : boneNodes) {
            // Skip bones not reached by FK — they keep Identity (bind pose)
            if (!visitedBones.count(boneName)) continue;

            auto it = boneMap.find(boneName);
            if (it == boneMap.end()) continue;

            int id = it->second.id;
            if (id >= 0 && id < (int)finalBoneMatrices.size())
                finalBoneMatrices[id] = node->globalTransform * it->second.offset;
        }
        // Bones completely absent from boneNodes keep Identity (already set above)

        // DEBUG: on first frame, print any bones in boneMap NOT visited by FK
        if (!debugPrinted) {
            debugPrinted = true;
            bool allGood = true;
            for (auto& [boneName, _] : boneMap) {
                if (!visitedBones.count(boneName)) {
                    std::cout << "[DEBUG] UNVISITED BONE: " << boneName << " (has vertex weights but not in FK tree!)\n";
                    allGood = false;
                }
            }
            if (allGood)
                std::cout << "[DEBUG] All " << boneMap.size() << " bones are visited by FK. Hierarchy is complete.\n";
        }
    }

    std::vector<glm::mat4> GetFinalBoneMatrices() {
        return finalBoneMatrices;
    }
};