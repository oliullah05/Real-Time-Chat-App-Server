
import ApiError from "../../errors/apiError";
import prisma from "../../shared/prisma";
import { TPagination } from "../conversation/conversation.type";




const getMessagesByConversationId = async (pagination: TPagination, conversationId: string, userId: string) => {

  //  calculate pagination
  const page = Number(pagination.page) || 1;
  const limit = Number(pagination.limit) || 10;
  const skip = (page - 1) * limit

  await prisma.user.findUniqueOrThrow({
    where: {
      id: userId,
      isDeleted: false
    }
  })


  // check this coversation his or others
  const isConversationValid = await prisma.conversation.findUniqueOrThrow({
    where: {
      id: conversationId,
      isDeleted: false
    }
  })



  if (!isConversationValid.participants.includes(userId)) {
    throw new ApiError(401, "You are not authorized")
  }

  const result = await prisma.message.findMany({
    where: {
      conversationId,
    },
    orderBy: {
      updatedAt: "asc"
    },
    skip,

    take: limit,


  })
  // 9291d8b2-8ad7-4b7c-8647-1393d5a70dca/b89bd333-e286-47db-9034-ffd35338a9ea
  return {
    result,
    meta: {
      page,
      limit,
      total: result?.length || 0
    }
  };
}






export const MessageServices = {
  getMessagesByConversationId
}