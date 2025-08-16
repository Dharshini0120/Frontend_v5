/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import ReactFlow, {
  addEdge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Connection,
  Edge,
} from 'reactflow';
import 'reactflow/dist/style.css';
import Toolbar from './Toolbar';
import StartDialog from './StartDialog';
import ConnectionsPreviewModal from './ConnectionsPreviewModal';
import SectionNode from './SectionNode';
import QuestionnaireNode from '../../components/templates/QuestionnaireNode';
import TemplateEditQuestionNode from '../../components/templates/TemplateEditQuestionNode';
import { withPageLoader } from '@frontend/shared-ui';
// import DashboardLayout from '../../components/layout/DashboardLayout';
import { useSelector, useDispatch } from 'react-redux';
import { setTemplateMetadata, clearTemplateMetadata } from '../../store/templateSlice';
import type { RootState } from '../../store/store';
import { Button } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useRouter } from 'next/navigation';
import hardcodedTemplateData from '../../data/hardcodedTemplate.json';
import { toast } from 'react-toastify';

const QuestionnaireBuilder: React.FC<any> = ({
  isEditMode = false,
  questionnaireId,
}) => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [nodeId, setNodeId] = useState(1);
  const [showStartDialog, setShowStartDialog] = useState(true);
  const [showConnectionsPreview, setShowConnectionsPreview] = useState(false);

  // Initialize based on URL parameters
  const getInitialShowCreateAssessment = () => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const mode = urlParams.get('mode');
      return mode !== 'edit';
    }
    return true;
  };

  const [showCreateAssessment, setShowCreateAssessment] = useState(getInitialShowCreateAssessment);

  const nodeTypes = useMemo(
    () => ({
      questionNode: QuestionnaireNode,
      sectionNode: SectionNode,
      editQuestionNode: TemplateEditQuestionNode,
    }),
    []
  );

  const onConnect = useCallback(
    (params: Connection | Edge) => {
      const sourceNode = nodes.find((n) => n.id === params.source);
      const targetNode = nodes.find((n) => n.id === params.target);

      if (sourceNode && targetNode) {
        // Get the option text based on the source handle
        let optionText = 'Default';

        if (params.sourceHandle && params.sourceHandle.startsWith('option-')) {
          const optionIndex = parseInt(params.sourceHandle.split('-')[1]);
          optionText = sourceNode.data.options?.[optionIndex] || 'Default';
        } else if (params.sourceHandle === 'multi-all') {
          optionText = 'All Selected';
        } else if (params.sourceHandle === 'yes') {
          optionText = 'Yes';
        } else if (params.sourceHandle === 'no') {
          optionText = 'No';
        } else if (params.sourceHandle === 'text-output') {
          optionText = 'Any Text';
        }

        const newEdge: any = {
          ...params,
          id: `${params.source}-${params.target}-${params.sourceHandle || 'default'}-${Date.now()}`,
          type: 'smoothstep',
          animated: true,
          style: {
            stroke: '#2196f3',
            strokeWidth: 2,
            strokeDasharray: '5,5',
          },
          data: {
            optionText,
            sourceHandle: params.sourceHandle,
            condition: sourceNode.data.questionType,
          },
          label: optionText,
          labelStyle: {
            fill: '#2196f3',
            fontWeight: 600,
            fontSize: '12px',
          },
          labelBgStyle: {
            fill: 'white',
            fillOpacity: 0.9,
            rx: 4,
            stroke: '#2196f3',
            strokeWidth: 1,
          },
          labelBgPadding: [4, 8],
          labelShowBg: true,
        };

        setEdges((eds) => addEdge(newEdge, eds));
      }
    },
    [nodes, setEdges]
  );

  const dispatch = useDispatch();
  const templateMetadata = useSelector((state: RootState) => 
    state.template?.metadata || {
      templateName: '',
      facilityTypes: [],
      facilityServices: [],
    }
  );
  const isMetadataSet = useSelector((state: RootState) => 
    state.template?.isMetadataSet || false
  );

  const handleAddQuestion = (metaData?: any) => {
    if (metaData) {
      // Store metadata in Redux
      dispatch(setTemplateMetadata({
        templateName: metaData.templateName,
        facilityTypes: metaData.facilityTypes,
        facilityServices: metaData.serviceLines, // mapping serviceLines to facilityServices
      }));
    }

    setShowStartDialog(false);

    // Position the edit node in the center-right area of the canvas
    const tempNode = {
      id: 'temp-edit-node',
      type: 'editQuestionNode',
      position: {
        x: 400,
        y: 250,
      },
      data: {
        question: '',
        questionType: 'text-input',
        options: ['Option 1', 'Option 2'],
        isRequired: false,
        isNewQuestion: true,
        onSave: handleSaveNewQuestion,
        onCancel: handleCancelNewQuestion,
      },
    };

    setNodes((nds) => [...nds, tempNode]);
  };

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setNodes((nds) => nds.filter((node) => node.id !== nodeId));
      setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    },
    [setNodes, setEdges]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, newData: any) => {
      setNodes((nds) =>
        nds.map((node) => (node.id === nodeId ? { ...node, data: { ...node.data, ...newData } } : node))
      );

      // Update connected edge labels when options change
      if (newData.options) {
        setEdges((eds) =>
          eds.map((edge) => {
            if (edge.source === nodeId && edge.sourceHandle?.startsWith('option-')) {
              const optionIndex = parseInt(edge.sourceHandle.split('-')[1]);
              const newOptionText = newData.options[optionIndex];

              if (newOptionText) {
                return {
                  ...edge,
                  label: newOptionText,
                  data: {
                    ...edge.data,
                    optionText: newOptionText,
                  },
                };
              }
            }
            return edge;
          })
        );
      }
    },
    [setNodes, setEdges]
  );

  const handleUpdateEdgeLabels = useCallback(
    (nodeId: string, newOptions: string[]) => {
      setEdges((eds) =>
        eds.map((edge) => {
          if (edge.source === nodeId && edge.sourceHandle?.startsWith('option-')) {
            const optionIndex = parseInt(edge.sourceHandle.split('-')[1]);
            const newOptionText = newOptions[optionIndex];

            if (newOptionText) {
              return {
                ...edge,
                label: newOptionText,
                data: {
                  ...edge.data,
                  optionText: newOptionText,
                },
              };
            }
          }
          return edge;
        })
      );
    },
    [setEdges]
  );

  const addQuestionNode = useCallback(
    (questionData) => {
      const headerHeight = 93;
      const newNode = {
        id: `${nodeId}`,
        type: 'questionNode',
        position: {
          x: Math.random() * 400 + 100,
          y: Math.random() * 300 + (headerHeight + 50),
        },
        data: {
          ...questionData,
          onUpdate: handleUpdateNode,
          onDelete: handleDeleteNode,
          onUpdateEdgeLabels: handleUpdateEdgeLabels,
        },
      };
      setNodes((nds) => [...nds, newNode]);
      setNodeId((prev) => prev + 1);
    },
    [nodeId, setNodes, setEdges, handleUpdateNode, handleDeleteNode, handleUpdateEdgeLabels]
  );

  const addSectionNode = useCallback(() => {
    const headerHeight = 93;
    const newNode = {
      id: `section-${nodeId}`,
      type: 'sectionNode',
      position: {
        x: Math.random() * 400 + 100,
        y: Math.random() * 300 + (headerHeight + 50),
      },
      data: {
        sectionName: '',
        weight: 1, // Default weight
        onUpdate: handleUpdateNode,
        onDelete: handleDeleteNode,
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setNodeId((prev) => prev + 1);
  }, [nodeId, setNodes, handleUpdateNode, handleDeleteNode]);

  const handleSaveQuestionnaire = async () => {
    if (nodes.length === 0) {
      toast.error('Please add at least one question before saving.');
      return;
    }

    // Check if we're in edit mode
    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    const isEditMode = mode === 'edit';

    // For edit mode, check if we have metadata from the existing template
    const hasMetadata = isMetadataSet || 
      (isEditMode && (templateMetadata.templateName || templateMetadata.facilityTypes.length > 0 || templateMetadata.facilityServices.length > 0));

    if (!hasMetadata && !isEditMode) {
      toast.error('Please set template metadata first by clicking Add Question.');
      return;
    }

    // Check if we're editing an existing template
    let templateId: string | null = null;
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      templateId = urlParams.get('templateId');
    }

    let name, description, finalId;

    if (templateId) {
      // If editing existing template, use existing data
      if (typeof window === 'undefined') return;
      const existingDrafts = JSON.parse(localStorage.getItem('templateDrafts') || '[]');
      const existingTemplate = existingDrafts.find((d: any) => d.id === templateId);

      if (existingTemplate) {
        name = existingTemplate.name || templateMetadata.templateName;
        description = existingTemplate.description || '';
        finalId = templateId;
      } else {
        name = templateMetadata.templateName;
        description = '';
        finalId = Date.now().toString();
      }
    } else {
      // If new template, use metadata from start dialog
      name = templateMetadata.templateName;
      description = '';
      finalId = Date.now().toString();
    }

    if (!name || !name.trim()) {
      toast.error('Template name is required! Please set it in the start dialog.');
      return;
    }

    try {
      const payload = {
        templateName: templateMetadata.templateName,
        facilityTypes: templateMetadata.facilityTypes,
        facilityServices: templateMetadata.facilityServices,
        questionnaire: {
          id: finalId,
          name: name.trim(),
          description: description.trim(),
          nodes,
          edges,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'Completed',
        }
      };

      // Save with metadata
      const questionnaire = {
        ...payload.questionnaire,
        templateName: payload.templateName,
        facilityTypes: payload.facilityTypes,
        facilityServices: payload.facilityServices,
      };

      // Update the template in templateDrafts to mark as completed
      if (typeof window === 'undefined') return;
      const existingDrafts = JSON.parse(localStorage.getItem('templateDrafts') || '[]');
      const draftIndex = existingDrafts.findIndex((d: any) => d.id === finalId);

      if (draftIndex >= 0) {
        // Update existing draft
        existingDrafts[draftIndex] = {
          ...existingDrafts[draftIndex],
          ...questionnaire,
          createdAt: existingDrafts[draftIndex].createdAt, // Preserve original creation date
        };
      } else {
        // Add new completed template
        existingDrafts.push(questionnaire);
      }

      localStorage.setItem('templateDrafts', JSON.stringify(existingDrafts));

      // Also save to SavedTemplates
      const existingSavedTemplates = JSON.parse(localStorage.getItem('SavedTemplates') || '[]');
      const savedTemplate = {
        ...questionnaire,
        version: 'V1'
      };
      existingSavedTemplates.push(savedTemplate);
      localStorage.setItem('SavedTemplates', JSON.stringify(existingSavedTemplates));

      toast.success(` Questionnaire "${name}" saved successfully!`);

      // Clear metadata after successful save
      dispatch(clearTemplateMetadata());
    } catch (error: any) {
      console.error('❌ Error saving questionnaire:', error);
      toast.error('Failed to save questionnaire: ' + error.message);
    }
  };

  const handleExportJSON = () => {
    const questionnaire = { nodes, edges };
    const blob = new Blob([JSON.stringify(questionnaire, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'questionnaire.json';
    a.click();
  };

  const handleClearAll = () => {
    setNodes([]);
    setEdges([]);
    setNodeId(1);
  };

  const handleSaveNewQuestion = (newQuestionData: any) => {
    // Remove temp edit node
    setNodes((nds) => nds.filter((node) => node.id !== 'temp-edit-node'));

    // Add actual question node
    addQuestionNode(newQuestionData);
  };

  const handleCancelNewQuestion = () => {
    // Remove temp edit node
    setNodes((nds) => nds.filter((node) => node.id !== 'temp-edit-node'));
  };

  const handlePreviewConnections = () => {
    setShowConnectionsPreview(true);
  };

  // IMPORTANT: this expects a parsed object (Toolbar already parses file)
  const handleImportJSON = (jsonData: any) => {
    try {
      if (jsonData?.nodes && jsonData?.edges) {
        // Clear existing nodes and edges
        setNodes([]);
        setEdges([]);

        // Import nodes with proper data structure (re-attach handlers)
        const importedNodes = jsonData.nodes.map((node: any) => ({
          ...node,
          data: {
            ...node.data,
            onUpdate: handleUpdateNode,
            onDelete: handleDeleteNode,
            onUpdateEdgeLabels: handleUpdateEdgeLabels,
          },
        }));

        setNodes(importedNodes);
        setEdges(jsonData.edges);

        // Update node ID counter
        const maxId = Math.max(...jsonData.nodes.map((n: any) => parseInt(n.id) || 0), 0);
        setNodeId(maxId + 1);

        alert('✅ JSON imported successfully.');
      } else {
        alert('Invalid JSON format. Expected nodes and edges properties.');
      }
    } catch (error) {
      console.error('❌ Error importing JSON:', error);
      alert('Failed to import JSON file');
    }
  };

  const handleSaveAsDraft = async () => {
    if (nodes.length === 0) {
      toast.error('Please add at least one question before saving as draft.');
      return;
    }

    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const templateId = urlParams.get('templateId');

    let name, description;

    if (templateId) {
      // If editing, get existing template data
      if (typeof window === 'undefined') return;
      const existingDrafts = JSON.parse(localStorage.getItem('templateDrafts') || '[]');
      const existingTemplate = existingDrafts.find((d: any) => d.id === templateId);

      if (existingTemplate) {
        name = existingTemplate.name;
        description = existingTemplate.description;
      } else {
        name = prompt('Enter template name:');
        description = prompt('Enter template description (optional):') || '';
      }
    } else {
      // If new template, prompt for name
      name = prompt('Enter template name:');
      description = prompt('Enter template description (optional):') || '';
    }

    if (!name || !name.trim()) {
      toast.error('Template name is required!');
      return;
    }

    try {
      const draft: any = {
        id: templateId || Date.now().toString(),
        name: name.trim(),
        description: description.trim(),
        nodes,
        edges,
        status: 'In Progress',
        createdAt: templateId ? undefined : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isDraft: true,
      };

      // Save draft to localStorage
      if (typeof window === 'undefined') return;
      const existingDrafts = JSON.parse(localStorage.getItem('templateDrafts') || '[]');
      const existingIndex = existingDrafts.findIndex((d: any) => d.id === draft.id);

      if (existingIndex >= 0) {
        // Update existing draft, preserve createdAt
        existingDrafts[existingIndex] = {
          ...existingDrafts[existingIndex],
          ...draft,
          createdAt: existingDrafts[existingIndex].createdAt,
        };
      } else {
        // Add new draft
        draft.createdAt = new Date().toISOString();
        existingDrafts.push(draft);
      }

      localStorage.setItem('templateDrafts', JSON.stringify(existingDrafts));
      toast.success(`📄 Template "${name}" saved as draft successfully!`);
    } catch (error: any) {
      console.error('❌ Error saving draft:', error);
      toast.error('Failed to save draft: ' + error.message);
    }
  };

  // Update node data with handlers
  useEffect(() => {
    setNodes((nds) =>
      nds.map((node) => ({
        ...node,
        data: {
          ...node.data,
          onUpdate: handleUpdateNode,
          onDelete: handleDeleteNode,
          onUpdateEdgeLabels: handleUpdateEdgeLabels,
        },
      }))
    );
  }, [handleUpdateNode, handleDeleteNode, handleUpdateEdgeLabels]);

  // Load draft when editing
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    const templateId = urlParams.get('templateId');

    if (mode === 'edit' && templateId) {
      // Skip the popup for edit mode
      setShowCreateAssessment(false);
      setShowStartDialog(false);

      let template = null;

      // Check if it's the hardcoded template
      if (templateId === '1755178644364') {
        template = hardcodedTemplateData;
      } else if (templateId === hardcodedTemplateData.id) {
        template = hardcodedTemplateData;
      } else {
        // Load from localStorage for other templates
        const drafts = JSON.parse(localStorage.getItem('templateDrafts') || '[]');
        template = drafts.find((d: any) => d.id === templateId);
      }

      if (template) {
        // Load metadata if it exists
        dispatch(setTemplateMetadata({
          templateName: template.templateName || template.name || '',
          facilityTypes: template.facilityTypes || [],
          facilityServices: template.facilityServices || [],
        }));

        // Load nodes with proper function references
        const loadedNodes = template.nodes.map((node: any) => ({
          ...node,
          data: {
            ...node.data,
            onUpdate: handleUpdateNode,
            onDelete: handleDeleteNode,
            onUpdateEdgeLabels: handleUpdateEdgeLabels,
          },
        }));

        setNodes(loadedNodes);
        setEdges(template.edges || []);

        // Update nodeId to continue from the highest existing ID
        const maxId = Math.max(...template.nodes.map((node: any) => parseInt(node.id) || 0), 0);
        setNodeId(maxId + 1);
      }
    } else {
      // Show popup only for new questionnaires
      setShowCreateAssessment(true);
    }
  }, [handleUpdateNode, handleDeleteNode, handleUpdateEdgeLabels, dispatch]);

  const checkIsEditMode = () => {
    if (typeof window === 'undefined') return false;

    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    const templateId = urlParams.get('templateId');
    return mode === 'edit' && templateId;
  };

  const router = useRouter();

  return (
    // <DashboardLayout>
      <div style={{ width: '100%', height: 'calc(100vh - 128px)', position: 'relative' }}>
        {/* Back Button */}
        <Button
          onClick={() => router.push('/templates')}
          startIcon={<ArrowBack />}
          sx={{
            position: 'absolute',
            top: '10px',
            left: '20px',
            color: '#3a7de6',
            textTransform: 'none',
            fontWeight: 500,
            fontFamily: 'var(--font-inter), sans-serif',
            zIndex: 1001,
            backgroundColor: 'white',
            border: '1px solid #eff0f1ff',
            borderRadius: '8px',
            padding: '8px 16px',
            '&:hover': {
              backgroundColor: '#f8f9fa',
            },
          }}
          variant="outlined"
        >
          Back to Templates
        </Button>

        <Toolbar
          onAddQuestion={handleAddQuestion}
          onAddSection={addSectionNode}
          onSave={handleSaveQuestionnaire}
          onSaveAsDraft={handleSaveAsDraft}
          onExportJSON={handleExportJSON}
          onImportJSON={handleImportJSON}
          onClearAll={handleClearAll}
          onPreviewConnections={handlePreviewConnections}
          hideIcons={showStartDialog && !checkIsEditMode()}
          position="top-right"
        />

        <div style={{ height: 'calc(100vh - 80px)', position: 'relative' }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{
              padding: 0.1,
              minZoom: 0.1,
              maxZoom: 2,
            }}
            defaultEdgeOptions={{
              type: 'smoothstep',
              animated: true,
              style: {
                stroke: '#2196f3',
                strokeWidth: 2,
                strokeDasharray: '5,5',
              },
            }}
            connectionLineStyle={{
              stroke: '#2196f3',
              strokeWidth: 2,
              strokeDasharray: '5,5',
            }}
          >
            <Controls />
            <MiniMap />
            <Background variant={'dot' as any} gap={12} size={1} />
          </ReactFlow>
        </div>

        {showStartDialog && !checkIsEditMode() && (
          <StartDialog onAddQuestion={handleAddQuestion} onCancel={() => setShowStartDialog(false)} />
        )}

        {showConnectionsPreview && (
          <ConnectionsPreviewModal nodes={nodes} edges={edges} onClose={() => setShowConnectionsPreview(false)} />
        )}
      </div>
    // </DashboardLayout>
  );
};

export default withPageLoader(QuestionnaireBuilder);
