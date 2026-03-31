var express = require("express");
var router = express.Router();
const mongoose = require("mongoose");

let messageModel = require("../schemas/messages");
let userModel = require("../schemas/users");
let { CheckLogin } = require("../utils/authHandler");

router.get("/:userID", CheckLogin, async function (req, res, next) {
  try {
    const currentUserId = req.user._id;
    const otherUserId = req.params.userID;

    if (!mongoose.Types.ObjectId.isValid(otherUserId)) {
      return res.status(400).send({ message: "userID khong hop le" });
    }

    const messages = await messageModel
      .find({
        $or: [
          { from: currentUserId, to: otherUserId },
          { from: otherUserId, to: currentUserId }
        ]
      })
      .sort({ createdAt: 1 })
      .populate("from", "username email fullName avatarUrl")
      .populate("to", "username email fullName avatarUrl");

    res.send(messages);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

router.post("/", CheckLogin, async function (req, res, next) {
  try {
    const from = req.user._id;
    const { to, messageContent } = req.body;

    if (!to || !mongoose.Types.ObjectId.isValid(to)) {
      return res.status(400).send({ message: "to khong hop le" });
    }
    if (!messageContent || !messageContent.type || !messageContent.text) {
      return res.status(400).send({ message: "thieu messageContent" });
    }
    if (!["file", "text"].includes(messageContent.type)) {
      return res.status(400).send({ message: "type phai la file hoac text" });
    }
    if (String(messageContent.text).trim().length === 0) {
      return res.status(400).send({ message: "text khong duoc rong" });
    }

    const receiver = await userModel.findOne({ _id: to, isDeleted: false });
    if (!receiver) {
      return res.status(404).send({ message: "nguoi nhan khong ton tai" });
    }

    let newMessage = new messageModel({
      from: from,
      to: to,
      messageContent: {
        type: messageContent.type,
        text: messageContent.text
      }
    });

    newMessage = await newMessage.save();
    newMessage = await newMessage.populate("from", "username email fullName avatarUrl");
    newMessage = await newMessage.populate("to", "username email fullName avatarUrl");

    res.send(newMessage);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

router.get("/", CheckLogin, async function (req, res, next) {
  try {
    const currentUserId = req.user._id.toString();

    const messages = await messageModel
      .find({
        $or: [{ from: req.user._id }, { to: req.user._id }]
      })
      .sort({ createdAt: -1 })
      .populate("from", "username email fullName avatarUrl")
      .populate("to", "username email fullName avatarUrl");

    const seen = new Set();
    const lastMessages = [];

    for (const msg of messages) {
      const fromId = msg.from._id.toString();
      const toId = msg.to._id.toString();
      const partnerId = fromId === currentUserId ? toId : fromId;
      if (!seen.has(partnerId)) {
        seen.add(partnerId);
        lastMessages.push(msg);
      }
    }

    res.send(lastMessages);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

module.exports = router;
