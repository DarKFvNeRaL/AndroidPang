"""Read the small CMU/Hahne BVH samples for this isolated animation study.

The first sample in these converted BVHs is an invented T-pose, not mocap.
World positions are returned in the BVH's original coordinate system and units.
"""
from dataclasses import dataclass
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation


@dataclass
class Joint:
    name: str
    parent: int
    offset: np.ndarray
    channels: list[str]
    start: int = 0


def read_bvh(path):
    text = Path(path).read_text(encoding='utf-8')
    head, body = text.split('MOTION', 1)
    joints, stack, pending, channel_count = [], [], None, 0
    for line in head.splitlines():
        words = line.split()
        if not words:
            continue
        if words[0] in ('ROOT', 'JOINT'):
            pending = words[1]
        elif words[:2] == ['End', 'Site']:
            pending = joints[stack[-1]].name + '_end'
        elif words[0] == '{':
            joints.append(Joint(pending, stack[-1] if stack else -1,
                                np.zeros(3), [], channel_count))
            stack.append(len(joints)-1)
        elif words[0] == '}':
            stack.pop()
        elif words[0] == 'OFFSET':
            joints[stack[-1]].offset = np.asarray([float(x) for x in words[1:4]])
        elif words[0] == 'CHANNELS':
            joint = joints[stack[-1]]
            joint.channels = words[2:2+int(words[1])]
            joint.start = channel_count
            channel_count += len(joint.channels)
    lines = body.strip().splitlines()
    nframes = int(lines[0].split(':', 1)[1])
    frame_time = float(lines[1].split(':', 1)[1])
    values = np.fromstring(' '.join(lines[2:]), sep=' ').reshape(nframes, channel_count)
    return joints, values, frame_time


def joint_positions(joints, values):
    n = len(values)
    locations = np.zeros((n, len(joints), 3))
    rotations = np.zeros((n, len(joints), 3, 3))
    for i, joint in enumerate(joints):
        offset = np.tile(joint.offset, (n, 1))
        order, angles = [], []
        for k, channel in enumerate(joint.channels):
            axis = 'XYZ'.index(channel[0].upper())
            if channel.endswith('position'):
                offset[:, axis] += values[:, joint.start+k]
            elif channel.endswith('rotation'):
                order.append(channel[0].upper())
                angles.append(values[:, joint.start+k])
        matrix = (Rotation.from_euler(''.join(order), np.stack(angles, axis=1), degrees=True).as_matrix()
                  if angles else np.broadcast_to(np.eye(3), (n, 3, 3)))
        if joint.parent < 0:
            locations[:, i] = offset
            rotations[:, i] = matrix
        else:
            parent = joint.parent
            locations[:, i] = locations[:, parent] + np.einsum('nij,nj->ni', rotations[:, parent], offset)
            rotations[:, i] = np.einsum('nij,njk->nik', rotations[:, parent], matrix)
    return {joint.name: locations[:, i] for i, joint in enumerate(joints)}


if __name__ == '__main__':
    import sys
    joints, values, dt = read_bvh(sys.argv[1])
    positions = joint_positions(joints, values)
    print(f'{len(values)} frames, {dt:.7f}s/frame, {len(joints)} joints')
    for name in ('Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
                 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'):
        if name in positions:
            p = positions[name]
            print(name, 'start', np.round(p[1], 2), 'end', np.round(p[-1], 2),
                  'range', np.round(np.ptp(p[1:], axis=0), 2))
