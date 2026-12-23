const prisma = require('./db');
const { validateVulnerabilityUpdate } = require('./vulnerability.validation');

const getVulnerabilities = async (req, res) => {
  try {
    const data = await prisma.assetVulnerability.findMany({
      where: { organization_id: req.user.orgId },
      include: { vulnerability: true, asset: true, user: { select: { id: true, name: true } } },
      orderBy: { risk_score: 'desc' }
    });
    return res.json(data);
  } catch (error) {
    console.error('Vulnerability listing failed:', error);
    return res.status(500).json({ message: 'Unable to fetch vulnerabilities.' });
  }
};

const updateVulnerability = async (req, res) => {
  try {
    const validation = validateVulnerabilityUpdate(req.body);
    if (validation.error) return res.status(400).json({ message: validation.error });
    const data = validation.data;
    if (data.assigned_to) {
      const assignee = await prisma.organizationMembership.findUnique({
        where: { organization_id_user_id: { organization_id: req.user.orgId, user_id: data.assigned_to } },
        select: { id: true }
      });
      if (!assignee) return res.status(400).json({ message: 'Selected assignee is not a member of this workspace.' });
    }
    const updated = await prisma.$transaction(async tx => {
      const current = await tx.assetVulnerability.findFirst({
        where: { id: req.params.id, organization_id: req.user.orgId }
      });
      if (!current) return null;
      const record = await tx.assetVulnerability.update({
        where: { id: current.id },
        data: {
          status: data.status ?? current.status,
          assigned_to: Object.prototype.hasOwnProperty.call(data, 'assigned_to') ? data.assigned_to : current.assigned_to,
          due_date: Object.prototype.hasOwnProperty.call(data, 'due_date') ? data.due_date : current.due_date
        }
      });
      if (data.status && data.status !== current.status) {
        await tx.remediationHistory.create({
          data: {
            organization_id: req.user.orgId,
            asset_vuln_id: current.id,
            changed_by: req.user.id,
            old_status: current.status,
            new_status: data.status,
            notes: 'Status updated from the vulnerability dashboard.'
          }
        });
      }
      return record;
    });
    if (!updated) return res.status(404).json({ message: 'Vulnerability record not found.' });
    return res.json({ message: 'Vulnerability updated successfully.', data: updated });
  } catch (error) {
    console.error('Vulnerability update failed:', error);
    return res.status(500).json({ message: 'Unable to update vulnerability.' });
  }
};
module.exports = { getVulnerabilities, updateVulnerability };
