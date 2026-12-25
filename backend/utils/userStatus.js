const APPROVED_STATUSES = ['approved', 'active'];

const isApprovedStatus = (status) => APPROVED_STATUSES.includes(status);

module.exports = {
  APPROVED_STATUSES,
  isApprovedStatus,
};
