export const DEMO_PROFILES = {
  'DEMO-001': {
    employeeId: 'DEMO-001',
    name: 'Alice Evaluator',
    department: 'Engineering',
    thumbnailUri: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
    embedding: JSON.stringify(new Array(128).fill(0.1)), // Mock 128D embedding
  },
  'DEMO-002': {
    employeeId: 'DEMO-002',
    name: 'Bob Prototype',
    department: 'Design',
    thumbnailUri: 'https://i.pravatar.cc/150?u=a042581f4e29026704e',
    embedding: JSON.stringify(new Array(128).fill(0.2)),
  },
  'DEMO-003': {
    employeeId: 'DEMO-003',
    name: 'Charlie Hackathon',
    department: 'Product',
    thumbnailUri: 'https://i.pravatar.cc/150?u=a042581f4e29026704f',
    embedding: JSON.stringify(new Array(128).fill(0.3)),
  }
};
