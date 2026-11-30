// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQApproval} from "bowline/contracts/approval/PQApproval.sol";
import {PQText} from "bowline/contracts/approval/PQText.sol";

/// @title PayRequests
/// @notice Pay requests whose terms the payee approves with their ML-DSA-87 key. A request is paid
/// with a native QOR transfer whose memo names the request; this contract only stores the terms.
/// @dev The signed request text is
/// `cartouche-v1|pay|9800|<payrequests>|<payee>|<amountUqor>|<noteHash>|<nonce>|<expiry>`, with
/// `noteHash = keccak256(bytes(note))` computed here so the stored note always matches the signed hash.
contract PayRequests {
    string public constant COSMOS_CHAIN_ID = "qorechain-diana";
    uint256 public constant EVM_CHAIN_ID = 9800;
    uint256 public constant MAX_NOTE_BYTES = 140;

    struct Request {
        uint256 id;
        address payee;
        uint256 amountUqor;
        string note;
        bytes32 noteHash;
        uint64 expiry;
        uint64 nonce;
        bytes32 keyHash;
        uint64 createdAt;
    }

    uint256 public requestCount;

    mapping(uint256 id => Request) private _requests;
    mapping(address payee => uint256[]) private _requestIdsOf;
    mapping(address payee => mapping(uint64 nonce => bool)) public nonceUsed;

    event RequestCreated(uint256 indexed id, address indexed payee, uint256 amountUqor, string note, uint64 expiry);

    error ZeroAmount();
    error NoteTooLong(uint256 length);
    error Expired();
    error NonceUsed();

    /// @notice Stores a pay request signed by the caller's registered, possession-proven ML-DSA-87 key.
    /// @param amountUqor Amount to pay in uqor (1 QOR = 1,000,000 uqor).
    /// @param note Free text shown to the payer, at most 140 bytes.
    /// @param expiry Unix time after which the request can no longer be paid; must be in the future.
    /// @param nonce Value chosen by the payee, usable once per payee.
    /// @param pqSignature The 4,627-byte ML-DSA-87 signature over the request text.
    /// @return id The new request's id, counted from 1.
    function createRequest(
        uint256 amountUqor,
        string calldata note,
        uint64 expiry,
        uint64 nonce,
        bytes calldata pqSignature
    ) external returns (uint256 id) {
        if (amountUqor == 0) revert ZeroAmount();
        uint256 noteLength = bytes(note).length;
        if (noteLength > MAX_NOTE_BYTES) revert NoteTooLong(noteLength);
        if (expiry <= block.timestamp) revert Expired();
        if (nonceUsed[msg.sender][nonce]) revert NonceUsed();

        bytes32 noteHash = keccak256(bytes(note));
        bytes32 keyHash = PQApproval.verify(
            msg.sender,
            COSMOS_CHAIN_ID,
            bytes(requestText(msg.sender, amountUqor, noteHash, nonce, expiry)),
            pqSignature
        );

        nonceUsed[msg.sender][nonce] = true;
        id = ++requestCount;
        _requests[id] = Request({
            id: id,
            payee: msg.sender,
            amountUqor: amountUqor,
            note: note,
            noteHash: noteHash,
            expiry: expiry,
            nonce: nonce,
            keyHash: keyHash,
            createdAt: uint64(block.timestamp)
        });
        _requestIdsOf[msg.sender].push(id);

        emit RequestCreated(id, msg.sender, amountUqor, note, expiry);
    }

    /// @notice Returns a request by id; an unknown id returns a request whose payee is the zero address.
    function requestOf(uint256 id) external view returns (Request memory) {
        return _requests[id];
    }

    /// @notice Every request id the payee has created.
    function requestIdsOf(address payee) external view returns (uint256[] memory) {
        return _requestIdsOf[payee];
    }

    /// @notice The exact text a payee signs for a request on this contract.
    function requestText(
        address payee,
        uint256 amountUqor,
        bytes32 noteHash,
        uint64 nonce,
        uint64 expiry
    ) public view returns (string memory) {
        string[] memory parts = new string[](9);
        parts[0] = "cartouche-v1";
        parts[1] = "pay";
        parts[2] = PQText.decimal(EVM_CHAIN_ID);
        parts[3] = PQText.hexAddress(address(this));
        parts[4] = PQText.hexAddress(payee);
        parts[5] = PQText.decimal(amountUqor);
        parts[6] = PQText.hex32(noteHash);
        parts[7] = PQText.decimal(nonce);
        parts[8] = PQText.decimal(expiry);
        return PQText.join(parts);
    }
}
