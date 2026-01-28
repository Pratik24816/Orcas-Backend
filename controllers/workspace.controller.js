import Workspace from "../models/Workspace.js";


//@desc Create a new workspace
//@route POST /api/v1/workspace
//@access Private
export const createWorkspace = async (req, res) => {
    console.log('📩 Received create workspace request:', req.body);
    try {
        const { name, teamLeadName } = req.body;

        if(!name || !teamLeadName){
            return res.status(400).json({ error: "Name and team lead name are required" });
        }

        const workspace = await Workspace.create(
            {
             name:name.trim(), teamLeadName:teamLeadName.trim(),developers:[], 
            });

        res.status(201).json({
          success: true,
          data: workspace
        });
    } catch (error) {
        console.error('❌ Error creating workspace:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to create workspace',
          error: error.message,
        });
    }
};  



//@desc Get a workspace
//@route GET /api/v1/workspace/:workspaceId
//@access Private
export const getWorkspace = async (req, res) => {
    try {
    const { workspaceId } = req.params;

    const workspace = await Workspace.findOne({
      workspaceId,
      isActive: true,
    });

    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: 'Workspace not found',
      });
    }

    res.status(200).json({
      success: true,
      data: workspace,
    });
  } catch (error) {
    console.error('❌ Error fetching workspace:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch workspace',
      error: error.message,
    });
  }
};


// @desc    Get workspace summary (for dashboard)
// @route   GET /api/workspaces/:workspaceId/summary
// @access  Public
export const getWorkspaceSummary = async (req, res) => {
  try {
    const { workspaceId } = req.params;

    const workspace = await Workspace.findOne({
      workspaceId,
      isActive: true,
    }).select('workspaceId name teamLeadName developers createdAt');

    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: 'Workspace not found',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        workspaceId: workspace.workspaceId,
        name: workspace.name,
        teamLeadName: workspace.teamLeadName,
        developerCount: workspace.developers.length,
        createdAt: workspace.createdAt,
      },
    });
  } catch (error) {
    console.error('❌ Error fetching workspace summary:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch workspace summary',
      error: error.message,
    });
  }
};



