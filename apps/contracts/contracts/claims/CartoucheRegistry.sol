// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQApproval} from "bowline/contracts/approval/PQApproval.sol";
import {PQText} from "bowline/contracts/approval/PQText.sol";

/// @title CartoucheRegistry
/// @notice Identity claims linking an account to a GitHub username or a domain, each approved with the
/// account's ML-DSA-87 key and checked on chain by QoreChain's PQC precompiles.
/// @dev The signed claim text is
/// `cartouche-v1|claim|9800|<registry>|<platform>|<handle>|<owner>|<nonce>|<expiry>`, with addresses in
/// lowercase hex, `<platform>` as `github` or `domain`, and numbers in decimal.
contract CartoucheRegistry {
    string public constant COSMOS_CHAIN_ID = "qorechain-diana";
    uint256 public constant EVM_CHAIN_ID = 9800;
    uint8 public constant PLATFORM_GITHUB = 0;
    uint8 public constant PLATFORM_DOMAIN = 1;
    uint256 public constant MAX_HANDLE_BYTES = 100;

    struct Claim {
        uint256 id;
        address owner;
        uint8 platform;
        string handle;
        uint64 nonce;
        uint64 expiry;
        bytes32 keyHash;
        uint64 publishedAt;
        bool revoked;
    }

    uint256 public claimCount;

    mapping(uint256 id => Claim) private _claims;
    mapping(address owner => uint256[]) private _claimIdsOf;
    mapping(bytes32 handleKey => uint256[]) private _claimIdsOfHandle;
    mapping(address owner => mapping(uint64 nonce => bool)) public nonceUsed;

    event ClaimPublished(
        uint256 indexed id,
        address indexed owner,
        uint8 platform,
        string handle,
        uint64 expiry,
        bytes32 keyHash
    );
    event ClaimRevoked(uint256 indexed id);

    error UnknownPlatform(uint8 platform);
    error EmptyHandle();
    error HandleTooLong(uint256 length);
    error Expired();
    error NonceUsed();
    error NotClaimOwner();
    error AlreadyRevoked();

    /// @notice Publishes a claim signed by the caller's registered, possession-proven ML-DSA-87 key.
    /// @param platform 0 for a GitHub username, 1 for a domain.
    /// @param handle Lowercase username or domain, 1 to 100 bytes.
    /// @param nonce Value chosen by the caller, usable once per owner.
    /// @param expiry Unix time after which the claim no longer counts; must be in the future.
    /// @param pqSignature The 4,627-byte ML-DSA-87 signature over the claim text.
    /// @return id The new claim's id, counted from 1.
    function publishClaim(
        uint8 platform,
        string calldata handle,
        uint64 nonce,
        uint64 expiry,
        bytes calldata pqSignature
    ) external returns (uint256 id) {
        if (platform > PLATFORM_DOMAIN) revert UnknownPlatform(platform);
        uint256 length = bytes(handle).length;
        if (length == 0) revert EmptyHandle();
        if (length > MAX_HANDLE_BYTES) revert HandleTooLong(length);
        if (expiry <= block.timestamp) revert Expired();
        if (nonceUsed[msg.sender][nonce]) revert NonceUsed();

        bytes32 keyHash = PQApproval.verify(
            msg.sender,
            COSMOS_CHAIN_ID,
            bytes(claimText(platform, handle, msg.sender, nonce, expiry)),
            pqSignature
        );

        nonceUsed[msg.sender][nonce] = true;
        id = ++claimCount;
        _claims[id] = Claim({
            id: id,
            owner: msg.sender,
            platform: platform,
            handle: handle,
            nonce: nonce,
            expiry: expiry,
            keyHash: keyHash,
            publishedAt: uint64(block.timestamp),
            revoked: false
        });
        _claimIdsOf[msg.sender].push(id);
        _claimIdsOfHandle[handleKey(platform, handle)].push(id);

        emit ClaimPublished(id, msg.sender, platform, handle, expiry, keyHash);
    }

    /// @notice Revokes one of the caller's claims.
    function revokeClaim(uint256 id) external {
        Claim storage claim = _claims[id];
        if (claim.owner != msg.sender) revert NotClaimOwner();
        if (claim.revoked) revert AlreadyRevoked();
        claim.revoked = true;
        emit ClaimRevoked(id);
    }

    /// @notice Returns a claim by id; an unknown id returns a claim whose owner is the zero address.
    function getClaim(uint256 id) external view returns (Claim memory) {
        return _claims[id];
    }

    /// @notice Every claim id the account has published, revoked and expired ones included.
    function claimIdsOf(address owner) external view returns (uint256[] memory) {
        return _claimIdsOf[owner];
    }

    /// @notice Every claim id published for a handle on a platform, by any account.
    function claimIdsOfHandle(uint8 platform, string calldata handle) external view returns (uint256[] memory) {
        return _claimIdsOfHandle[handleKey(platform, handle)];
    }

    /// @notice The account's claims that are neither revoked nor expired.
    function claimsOf(address owner) external view returns (Claim[] memory active) {
        uint256[] storage ids = _claimIdsOf[owner];
        uint256 count;
        for (uint256 i = 0; i < ids.length; ++i) {
            if (_isActive(_claims[ids[i]])) ++count;
        }
        active = new Claim[](count);
        uint256 next;
        for (uint256 i = 0; i < ids.length; ++i) {
            Claim storage claim = _claims[ids[i]];
            if (_isActive(claim)) active[next++] = claim;
        }
    }

    /// @notice The exact text an owner signs for a claim on this registry.
    function claimText(
        uint8 platform,
        string calldata handle,
        address owner,
        uint64 nonce,
        uint64 expiry
    ) public view returns (string memory) {
        string[] memory parts = new string[](9);
        parts[0] = "cartouche-v1";
        parts[1] = "claim";
        parts[2] = PQText.decimal(EVM_CHAIN_ID);
        parts[3] = PQText.hexAddress(address(this));
        parts[4] = platformName(platform);
        parts[5] = handle;
        parts[6] = PQText.hexAddress(owner);
        parts[7] = PQText.decimal(nonce);
        parts[8] = PQText.decimal(expiry);
        return PQText.join(parts);
    }

    /// @notice The word a platform number stands for in claim texts.
    function platformName(uint8 platform) public pure returns (string memory) {
        if (platform == PLATFORM_GITHUB) return "github";
        if (platform == PLATFORM_DOMAIN) return "domain";
        revert UnknownPlatform(platform);
    }

    /// @notice The index key for a handle on a platform.
    function handleKey(uint8 platform, string calldata handle) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(platform, handle));
    }

    function _isActive(Claim storage claim) private view returns (bool) {
        return !claim.revoked && claim.expiry > block.timestamp;
    }
}
